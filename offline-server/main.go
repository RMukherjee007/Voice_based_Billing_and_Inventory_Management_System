// A dependency-free file server for the offline Docker image.
package main

import (
	"log"
	"mime"
	"net/http"
	"time"
)

func main() {
	// A scratch image has no operating-system MIME database.
	for ext, contentType := range map[string]string{
		".js":          "text/javascript",
		".wasm":        "application/wasm",
		".onnx":        "application/octet-stream",
		".webmanifest": "application/manifest+json",
	} {
		if err := mime.AddExtensionType(ext, contentType); err != nil {
			log.Fatal(err)
		}
	}
	files := http.FileServer(http.Dir("/site"))
	server := &http.Server{
		Addr:              ":8080",
		ReadHeaderTimeout: 10 * time.Second,
		Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Cache-Control", "no-cache")
			w.Header().Set("Content-Security-Policy", "connect-src 'self'")
			files.ServeHTTP(w, r)
		}),
	}
	log.Fatal(server.ListenAndServe())
}
