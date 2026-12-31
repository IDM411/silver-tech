package main

import (
	"fmt"
	"net"
	"os/exec"
	"time"

	"github.com/Microsoft/go-winio"
)

func pipes() (all []string) {
	for i := range 10 {
		all = append(all, fmt.Sprintf(`\\.\pipe\discord-ipc-%d`, i))
	}
	return
}

func dial(path string) (net.Conn, error) { t := time.Second; return winio.DialPipe(path, &t) }

func show(url string) { exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start() }
