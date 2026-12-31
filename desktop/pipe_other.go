//go:build !windows

package main

import (
	"cmp"
	"fmt"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
)

// Where the Discord app may be listening, in the order Discord documents.
func pipes() (all []string) {
	base := cmp.Or(os.Getenv("XDG_RUNTIME_DIR"), os.Getenv("TMPDIR"), os.Getenv("TMP"), os.Getenv("TEMP"), "/tmp")
	for _, d := range []string{"", "app/com.discordapp.Discord", "snap.discord"} {
		for i := range 10 {
			all = append(all, filepath.Join(base, d, fmt.Sprintf("discord-ipc-%d", i)))
		}
	}
	return
}

func dial(path string) (net.Conn, error) { return net.Dial("unix", path) }

func show(url string) {
	open := "xdg-open"
	if runtime.GOOS == "darwin" {
		open = "open"
	}
	exec.Command(open, url).Start()
}
