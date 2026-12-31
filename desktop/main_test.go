package main

import (
	"encoding/json"
	"net"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"testing/fstest"
	"time"
)

const id = "123456789012345678"

// Stands in for the Discord app.
type app struct {
	mu    sync.Mutex
	got   []string
	conns []net.Conn
}

func (a *app) last() string  { a.mu.Lock(); defer a.mu.Unlock(); return a.got[len(a.got)-1] }
func (a *app) first() string { a.mu.Lock(); defer a.mu.Unlock(); return a.got[0] }
func (a *app) drop()         { a.mu.Lock(); defer a.mu.Unlock(); a.conns[0].Close() }
func (a *app) lines() int    { a.mu.Lock(); defer a.mu.Unlock(); return len(a.conns) }
func discord(t *testing.T, refuse bool) (*app, string) {
	path := filepath.Join(t.TempDir(), "d")
	l, err := net.Listen("unix", path)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { l.Close() })
	a := &app{}
	go func() {
		for {
			c, err := l.Accept()
			if err != nil {
				return
			}
			a.mu.Lock()
			a.conns = append(a.conns, c)
			a.mu.Unlock()
			go func() {
				for {
					op, body, err := readFrame(c)
					if err != nil {
						return
					}
					var m struct {
						Args struct{ Activity json.RawMessage }
					}
					json.Unmarshal(body, &m)
					a.mu.Lock()
					if op == 0 {
						a.got = append(a.got, string(body))
					} else {
						a.got = append(a.got, string(m.Args.Activity))
					}
					a.mu.Unlock()
					if op == 0 {
						b := frame(1, map[string]any{"cmd": "DISPATCH", "evt": "READY"})
						if refuse {
							b = frame(2, map[string]any{"code": 4000})
						}
						c.Write(b[:5])
						time.Sleep(5 * time.Millisecond)
						c.Write(b[5:])
					}
				}
			}()
		}
	}()
	return a, path
}

func web(builtIn string, quiet time.Duration, paths ...string) func(method, path, body string, head ...string) (int, string) {
	h := handler(fstest.MapFS{"index.html": {Data: []byte("the game")}, "audio/rain.mp3": {Data: []byte("rain")}}, NewPresence(paths, 0), builtIn, "99", quiet)
	return func(method, path, body string, head ...string) (int, string) {
		r := httptest.NewRequest(method, path, strings.NewReader(body))
		r.Host = "localhost:99"
		for i := 0; i < len(head); i += 2 {
			if head[i] == "Host" {
				r.Host = head[i+1]
			} else {
				r.Header.Set(head[i], head[i+1])
			}
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		return w.Code, strings.TrimSpace(w.Body.String())
	}
}

func is(t *testing.T, got, want string) {
	t.Helper()
	if got != want {
		t.Fatalf("got %s, want %s", got, want)
	}
}

const wait = 60 * time.Millisecond

func TestShowsChangesAndRemoves(t *testing.T) {
	a, path := discord(t, false)
	ask := web("", time.Minute, filepath.Join(t.TempDir(), "nobody"), path)
	on := `{"on":true,"id":"` + id + `","details":"Case 003","state":"Chapter 2 of 5","start":1000,"clue":"secret"}`
	_, s := ask("POST", "/discord", on)
	is(t, s, `{"status":"shown"}`)
	time.Sleep(wait)
	is(t, a.first(), `{"client_id":"`+id+`","v":1}`)
	is(t, a.last(), `{"details":"Case 003","state":"Chapter 2 of 5","timestamps":{"start":1000},"instance":false}`)
	ask("POST", "/discord", strings.Replace(on, "Case 003", "At the bookshelf", 1))
	time.Sleep(wait)
	if !strings.Contains(a.last(), "bookshelf") || a.lines() != 1 {
		t.Fatal(a.last(), a.lines())
	}
	_, s = ask("POST", "/discord", `{"on":false}`)
	is(t, s, `{"status":"off"}`)
	time.Sleep(wait)
	is(t, a.last(), "null")
	ask("POST", "/discord", on)
	time.Sleep(wait)
	if !strings.Contains(a.last(), "Case 003") {
		t.Fatal(a.last())
	}
}

func TestBuiltInIDNeedsNothingFromThePlayer(t *testing.T) {
	a, path := discord(t, false)
	ask := web(id, time.Minute, path)
	_, s := ask("GET", "/discord", "")
	is(t, s, `{"helper":"digital-detective","ready":true,"status":"off"}`)
	_, s = ask("POST", "/discord", `{"on":true,"details":"Here"}`)
	is(t, s, `{"status":"shown"}`)
	is(t, a.first(), `{"client_id":"`+id+`","v":1}`)
}

func TestSilenceTakesItDown(t *testing.T) {
	a, path := discord(t, false)
	web(id, 100*time.Millisecond, path)("POST", "/discord", `{"on":true,"details":"Here"}`)
	time.Sleep(50 * time.Millisecond)
	is(t, a.last(), `{"details":"Here","instance":false}`)
	time.Sleep(150 * time.Millisecond)
	is(t, a.last(), "null")
}

func TestSaysWhatIsWrong(t *testing.T) {
	ask := web("", time.Minute, filepath.Join(t.TempDir(), "nobody"))
	_, s := ask("POST", "/discord", `{"on":true,"id":"`+id+`"}`)
	is(t, s, `{"status":"no-discord"}`)
	_, s = ask("POST", "/discord", `{"on":true,"id":"abc"}`)
	is(t, s, `{"status":"bad-id"}`)
	_, path := discord(t, true)
	_, s = web(id, time.Minute, path)("POST", "/discord", `{"on":true}`)
	is(t, s, `{"status":"bad-id"}`)
}

func TestComesBackAfterDiscordWasClosed(t *testing.T) {
	a, path := discord(t, false)
	ask := web(id, time.Minute, path)
	ask("POST", "/discord", `{"on":true,"details":"Here"}`)
	time.Sleep(wait)
	a.drop()
	time.Sleep(wait)
	_, s := ask("GET", "/discord", "")
	is(t, s, `{"helper":"digital-detective","ready":true,"status":"lost"}`)
	ask("POST", "/discord", `{"on":true,"details":"Here"}`)
	time.Sleep(wait)
	if a.lines() != 2 || !strings.Contains(a.last(), "Here") {
		t.Fatal(a.lines(), a.last())
	}
}

func TestListensToTheGameAlone(t *testing.T) {
	ask := web("", time.Minute)
	for _, c := range []struct {
		code         int
		method, path string
		head         []string
	}{
		{200, "GET", "/", nil}, {200, "GET", "/?fresh", nil}, {200, "GET", "/audio/rain.mp3", nil}, {404, "GET", "/main.go", nil}, {404, "POST", "/", nil}, {400, "POST", "/discord", nil},
		{403, "GET", "/", []string{"Host", "evil.example"}}, {403, "POST", "/discord", []string{"Origin", "https://evil.example"}},
	} {
		if code, _ := ask(c.method, c.path, "", c.head...); code != c.code {
			t.Errorf("%s %s %v: %d", c.method, c.path, c.head, code)
		}
	}
	if text(strings.Repeat("é", 500)) != strings.Repeat("é", 120) || text(" x ") != "" {
		t.Error("text")
	}
}
