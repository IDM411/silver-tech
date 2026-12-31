// The Digital Detective as one program. It serves the game to this computer only and, only while the
// switch in the game is on, tells the Discord app what to show. It talks to nobody else.
package main

import (
	"embed"
	"encoding/json"
	"fmt"
	"io"
	"io/fs"
	"net"
	"net/http"
	"os"
	"os/signal"
	"regexp"
	"strings"
	"sync"
	"syscall"
	"time"
)

const port = "4817"

// The built game. build.sh puts it here.
//
//go:embed game
var files embed.FS

// The Application ID of the game on Discord. It is public, not a secret. Empty until the game is registered;
// the player is then asked for one.
//
//go:embed discord-id.txt
var idFile string

var goodID = regexp.MustCompile(`^\d{17,20}$`)

func say(w http.ResponseWriter, code int, o any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(o)
}

func text(s string) string {
	r := []rune(strings.Join(strings.Fields(s), " "))
	if len(r) < 2 {
		return ""
	}
	return string(r[:min(len(r), 120)])
}

func handler(game fs.FS, p *Presence, builtIn, port string, quiet time.Duration) http.Handler {
	var mu sync.Mutex
	var bye *time.Timer
	pages := http.FileServerFS(game)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		// Other web pages must not be able to use this.
		own := func(h string) bool { return h == "localhost:"+port || h == "127.0.0.1:"+port }
		if o := r.Header.Get("Origin"); !own(r.Host) || (o != "" && !own(strings.TrimPrefix(o, "http://"))) {
			say(w, 403, map[string]any{"status": "refused"})
			return
		}
		if r.URL.Path != "/discord" {
			if r.Method != "GET" && r.Method != "HEAD" {
				say(w, 404, map[string]any{"status": "nothing here"})
				return
			}
			pages.ServeHTTP(w, r)
			return
		}
		if r.Method == "GET" {
			say(w, 200, map[string]any{"helper": "digital-detective", "status": p.Status(), "ready": builtIn != ""})
			return
		}
		var m struct {
			On                 bool
			ID, Details, State string
			Start              int64
		}
		if body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 4000)); r.Method != "POST" || err != nil || json.Unmarshal(body, &m) != nil {
			say(w, 400, map[string]any{"status": "refused"})
			return
		}
		mu.Lock()
		if bye != nil {
			bye.Stop()
		}
		if builtIn != "" {
			m.ID = builtIn
		}
		on := m.On && goodID.MatchString(m.ID)
		if on {
			// The page speaks up now and then. If it falls silent, it was closed.
			bye = time.AfterFunc(quiet, p.Off)
		}
		mu.Unlock()
		if !on {
			p.Off()
			say(w, 200, map[string]any{"status": map[bool]string{true: "bad-id", false: "off"}[m.On]})
			return
		}
		a := &Activity{Details: text(m.Details), State: text(m.State)}
		if m.Start > 0 {
			a.Timestamps = &Times{m.Start}
		}
		say(w, 200, map[string]any{"status": p.Show(m.ID, a)})
	})
}

func main() {
	game, _ := fs.Sub(files, "game")
	url, quietly := "http://localhost:"+port+"/", os.Getenv("NO_OPEN") != ""
	l, err := net.Listen("tcp", "127.0.0.1:"+port)
	if err != nil {
		if running(url) {
			fmt.Println("The game is already running. Opening it.")
			if !quietly {
				show(url)
			}
			time.Sleep(2 * time.Second)
			return
		}
		fmt.Println("Something else on this computer is using port " + port + ". Close it and try again.\nPress Enter to close this window.")
		fmt.Scanln()
		os.Exit(1)
	}
	p := NewPresence(pipes(), 4*time.Second)
	id := strings.TrimSpace(idFile)
	if !goodID.MatchString(id) {
		id = ""
	}
	go http.Serve(l, handler(game, p, id, port, 150*time.Second))
	fmt.Printf("\n  The Digital Detective is running at %s\n\n  Keep this window open while you play. Close it when you are done.\n  Discord shows nothing until you turn it on inside the game.\n\n", url)
	if !quietly {
		show(url)
	}
	stop := make(chan os.Signal, 1)
	signal.Notify(stop, os.Interrupt, syscall.SIGTERM, syscall.SIGHUP)
	<-stop
	p.Off()
}

func running(url string) bool {
	c := http.Client{Timeout: 2 * time.Second}
	r, err := c.Get(url + "discord")
	if err != nil {
		return false
	}
	defer r.Body.Close()
	var m struct{ Helper string }
	return json.NewDecoder(r.Body).Decode(&m) == nil && m.Helper == "digital-detective"
}
