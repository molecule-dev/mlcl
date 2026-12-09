package main

import (
	"context"
	"errors"
	"io/fs"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	"github.com/joho/godotenv"
)

func run() error {
	if err := godotenv.Load(); err != nil && !errors.Is(err, fs.ErrNotExist) {
		return errors.New("could not load .env")
	}
	port := os.Getenv("PORT")
	if port == "" {
		port = "4000"
	}
	if value, err := strconv.Atoi(port); err != nil || value < 1 || value > 65535 {
		return errors.New("PORT must be an integer from 1 to 65535")
	}
	host := os.Getenv("HOST")
	if host == "" {
		host = "127.0.0.1"
	}

	ctx, listen := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer listen()
	startup, cancel := context.WithTimeout(ctx, 15*time.Second)
	application, err := newApplication(startup)
	cancel()
	if err != nil {
		return err
	}
	defer func() {
		if err := application.Close(); err != nil {
			log.Print("could not close the application services")
		}
	}()

	server := &http.Server{
		Addr:              net.JoinHostPort(host, port),
		Handler:           application,
		ReadHeaderTimeout: 5 * time.Second,
		IdleTimeout:       60 * time.Second,
	}
{{SERVE_HTTP}}
}

func main() {
	if err := run(); err != nil {
		log.Fatal(err)
	}
}
