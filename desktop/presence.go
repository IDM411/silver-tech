package main

import (
	"encoding/binary"
	"encoding/json"
	"errors"
	"io"
	"net"
	"os"
	"strconv"
	"sync"
	"time"
)

// A frame for the Discord app: a number for the kind, a number for the length, then JSON, in one write.
func frame(op uint32, data any) []byte {
	body, _ := json.Marshal(data)
	b := make([]byte, 8, 8+len(body))
	binary.LittleEndian.PutUint32(b, op)
	binary.LittleEndian.PutUint32(b[4:], uint32(len(body)))
	return append(b, body...)
}

func readFrame(r io.Reader) (op uint32, body []byte, err error) {
	var head [8]byte
	if _, err = io.ReadFull(r, head[:]); err != nil {
		return
	}
	n := binary.LittleEndian.Uint32(head[4:])
	if n > 65536 {
		return 0, nil, errors.New("frame too long")
	}
	body = make([]byte, n)
	_, err = io.ReadFull(r, body)
	return binary.LittleEndian.Uint32(head[:4]), body, err
}

type Times struct {
	Start int64 `json:"start"`
}

// Activity holds the only fields that can ever reach Discord.
type Activity struct {
	Details    string `json:"details,omitempty"`
	State      string `json:"state,omitempty"`
	Timestamps *Times `json:"timestamps,omitempty"`
	Instance   bool   `json:"instance"`
}

func setActivity(a *Activity, nonce string) []byte {
	return frame(1, map[string]any{"cmd": "SET_ACTIVITY", "nonce": nonce, "args": map[string]any{"pid": os.Getpid(), "activity": a}})
}

// Presence is one line to the Discord app. Statuses: off, shown, no-discord, bad-id, lost.
type Presence struct {
	paths []string
	gap   time.Duration

	showing sync.Mutex // one Show at a time
	mu      sync.Mutex // everything below
	id      string
	status  string
	want    *Activity
	sent    string
	last    time.Time
	timer   *time.Timer
	conn    net.Conn
}

func NewPresence(paths []string, gap time.Duration) *Presence {
	return &Presence{paths: paths, gap: gap, status: "off"}
}

func (p *Presence) Status() string { p.mu.Lock(); defer p.mu.Unlock(); return p.status }

func (p *Presence) Show(id string, a *Activity) string {
	p.showing.Lock()
	defer p.showing.Unlock()
	p.mu.Lock()
	if p.id != id {
		p.off()
	}
	p.id, p.want = id, a
	joined := p.conn != nil
	p.mu.Unlock()
	if !joined {
		p.join(id)
	}
	p.mu.Lock()
	defer p.mu.Unlock()
	p.send()
	return p.status
}

func (p *Presence) join(id string) {
	var c net.Conn
	for _, path := range p.paths {
		if got, err := dial(path); err == nil {
			c = got
			break
		}
	}
	status := "no-discord"
	if c != nil {
		status = greet(c, id)
	}
	p.mu.Lock()
	defer p.mu.Unlock()
	// It may have been switched off while the door was being opened.
	if p.want == nil {
		if c != nil {
			c.Close()
		}
		return
	}
	p.status = status
	if status != "shown" {
		if c != nil {
			c.Close()
		}
		return
	}
	// A new line to Discord knows nothing of what the old one was told.
	p.conn, p.sent = c, ""
	go p.listen(c)
}

func greet(c net.Conn, id string) string {
	c.SetDeadline(time.Now().Add(5 * time.Second))
	defer c.SetDeadline(time.Time{})
	if _, err := c.Write(frame(0, map[string]any{"v": 1, "client_id": id})); err != nil {
		return "lost"
	}
	for {
		op, body, err := readFrame(c)
		if err != nil {
			return "lost"
		}
		var m struct {
			Evt  string `json:"evt"`
			Code int    `json:"code"`
		}
		json.Unmarshal(body, &m)
		switch {
		case op == 2 && m.Code == 4000:
			return "bad-id"
		case op == 2:
			return "lost"
		case op == 3:
			c.Write(frame(4, json.RawMessage(body)))
		case m.Evt == "READY":
			return "shown"
		}
	}
}

func (p *Presence) listen(c net.Conn) {
	for {
		op, body, err := readFrame(c)
		p.mu.Lock()
		if p.conn != c {
			p.mu.Unlock()
			return
		}
		if err != nil || op == 2 {
			p.conn, p.status = nil, "lost"
			c.Close()
			p.mu.Unlock()
			return
		}
		if op == 3 {
			p.write(frame(4, json.RawMessage(body)))
		}
		p.mu.Unlock()
	}
}

func (p *Presence) write(b []byte) {
	p.conn.SetWriteDeadline(time.Now().Add(2 * time.Second))
	p.conn.Write(b)
}

// Discord does not like a flood, so only the newest message is sent, a few seconds apart.
func (p *Presence) send() {
	if p.conn == nil || p.want == nil || p.timer != nil {
		return
	}
	if now, _ := json.Marshal(p.want); string(now) == p.sent {
		return
	}
	var t *time.Timer
	t = time.AfterFunc(max(0, time.Until(p.last.Add(p.gap))), func() {
		p.mu.Lock()
		defer p.mu.Unlock()
		if p.timer != t {
			return
		}
		p.timer = nil
		if p.conn == nil || p.want == nil {
			return
		}
		now, _ := json.Marshal(p.want)
		p.last, p.sent = time.Now(), string(now)
		p.write(setActivity(p.want, strconv.FormatInt(p.last.UnixMilli(), 10)))
	})
	p.timer = t
}

// Off takes it off the profile at once.
func (p *Presence) Off() { p.mu.Lock(); defer p.mu.Unlock(); p.off() }

func (p *Presence) off() {
	if p.timer != nil {
		p.timer.Stop()
		p.timer = nil
	}
	p.want, p.sent, p.status = nil, "", "off"
	if p.conn != nil {
		p.write(setActivity(nil, "off"))
		p.conn.Close()
		p.conn = nil
	}
}
