import Foundation
import Darwin

/// A read-only, loopback-only static server. A stable origin keeps WebKit progress
/// storage independent of where the application bundle is installed.
final class LocalLibrary {
    static let port: UInt16 = 49731
    static let origin = "http://127.0.0.1:\(port)"
    let root: URL
    private var listener: Int32 = -1
    private let queue = DispatchQueue(label: "com.justinsuo.CubeStudio.library", qos: .userInitiated, attributes: .concurrent)

    init(root: URL) { self.root = root.standardizedFileURL.resolvingSymlinksInPath() }

    func start() throws {
        listener = socket(AF_INET, SOCK_STREAM, 0)
        guard listener >= 0 else { throw failure("Could not create the local library connection.") }
        var enabled: Int32 = 1
        setsockopt(listener, SOL_SOCKET, SO_REUSEADDR, &enabled, socklen_t(MemoryLayout<Int32>.size))
        var address = sockaddr_in()
        address.sin_len = UInt8(MemoryLayout<sockaddr_in>.size)
        address.sin_family = sa_family_t(AF_INET)
        address.sin_port = Self.port.bigEndian
        address.sin_addr.s_addr = inet_addr("127.0.0.1")
        let bound = withUnsafePointer(to: &address) { pointer in
            pointer.withMemoryRebound(to: sockaddr.self, capacity: 1) {
                Darwin.bind(listener, $0, socklen_t(MemoryLayout<sockaddr_in>.size))
            }
        }
        guard bound == 0, listen(listener, 32) == 0 else {
            Darwin.close(listener); listener = -1
            throw failure("The local library port (\(Self.port)) is in use. Close the other Cube Studio window or app using that port, then reopen Cube Studio. Your saved progress is unchanged.")
        }
        let listeningSocket = listener
        queue.async { [weak self] in
            while let self, self.listener >= 0 {
                let client = accept(listeningSocket, nil, nil)
                if client < 0 { break }
                self.queue.async { self.respond(client) }
            }
        }
    }

    func stop() {
        if listener >= 0 { shutdown(listener, SHUT_RDWR); Darwin.close(listener); listener = -1 }
    }
    deinit { stop() }

    func file(for target: String) -> URL? {
        guard target.hasPrefix("/"), !target.hasPrefix("//"), !target.contains("#"),
              let encoded = target.split(separator: "?", maxSplits: 1, omittingEmptySubsequences: false).first,
              let path = String(encoded).removingPercentEncoding,
              !path.contains("\\"), !path.contains("\0"), !path.contains("\r"), !path.contains("\n") else { return nil }
        let parts = path.split(separator: "/", omittingEmptySubsequences: true).map(String.init)
        guard !parts.contains(".."), !parts.contains("."), !parts.contains(where: { $0.hasPrefix(".") }) else { return nil }
        let relative = parts.isEmpty ? "desktop.html" : parts.joined(separator: "/")
        let candidate = root.appendingPathComponent(relative).standardizedFileURL
        // Reject symbolic links at every component, rather than only checking
        // whether their eventual destination happens to remain inside the bundle.
        var item = root
        for part in relative.split(separator: "/") {
            item.appendPathComponent(String(part))
            if (try? item.resourceValues(forKeys: [.isSymbolicLinkKey]).isSymbolicLink) == true { return nil }
        }
        guard candidate.path.hasPrefix(root.path + "/"),
              (try? candidate.resourceValues(forKeys: [.isRegularFileKey]).isRegularFile) == true else { return nil }
        return candidate
    }

    static func mime(_ file: URL) -> String {
        switch file.pathExtension.lowercased() {
        case "html": return "text/html; charset=utf-8"
        case "js": return "text/javascript; charset=utf-8"
        case "css": return "text/css; charset=utf-8"
        case "json", "webmanifest": return "application/json; charset=utf-8"
        case "svg": return "image/svg+xml"
        case "png": return "image/png"
        case "jpg", "jpeg": return "image/jpeg"
        case "webp": return "image/webp"
        case "ico": return "image/x-icon"
        case "woff2": return "font/woff2"
        case "mp3": return "audio/mpeg"
        case "mp4": return "video/mp4"
        default: return "application/octet-stream"
        }
    }

    private func respond(_ socket: Int32) {
        defer { Darwin.close(socket) }
        var noSignal: Int32 = 1
        setsockopt(socket, SOL_SOCKET, SO_NOSIGPIPE, &noSignal, socklen_t(MemoryLayout<Int32>.size))
        var timeout = timeval(tv_sec: 5, tv_usec: 0)
        setsockopt(socket, SOL_SOCKET, SO_RCVTIMEO, &timeout, socklen_t(MemoryLayout<timeval>.size))
        setsockopt(socket, SOL_SOCKET, SO_SNDTIMEO, &timeout, socklen_t(MemoryLayout<timeval>.size))
        var request = Data(), chunk = [UInt8](repeating: 0, count: 4096)
        while request.range(of: Data("\r\n\r\n".utf8)) == nil && request.count < 16384 {
            let count = recv(socket, &chunk, chunk.count, 0)
            if count <= 0 { return }
            request.append(contentsOf: chunk.prefix(count))
        }
        guard request.count <= 16384, let headerEnd = request.range(of: Data("\r\n\r\n".utf8)),
              let text = String(data: request[..<headerEnd.lowerBound], encoding: .utf8) else { reply(socket, 400, "Bad Request"); return }
        let lines = text.components(separatedBy: "\r\n")
        let first = lines[0].split(separator: " ")
        guard first.count == 3, first[2] == "HTTP/1.1" || first[2] == "HTTP/1.0" else { reply(socket, 400, "Bad Request"); return }
        let method = String(first[0])
        guard method == "GET" || method == "HEAD" else { reply(socket, 405, "Method Not Allowed"); return }
        let hostLines = lines.dropFirst().filter { $0.lowercased().hasPrefix("host:") }
        guard hostLines.count == 1,
              hostLines[0].dropFirst(5).trimmingCharacters(in: .whitespaces) == "127.0.0.1:\(Self.port)" else { reply(socket, 403, "Forbidden"); return }
        // Only this app's origin may make cross-document resource requests.
        if let origin = lines.dropFirst().first(where: { $0.lowercased().hasPrefix("origin:") }),
           origin.dropFirst(7).trimmingCharacters(in: .whitespaces) != Self.origin {
            reply(socket, 403, "Forbidden"); return
        }
        guard let file = file(for: String(first[1])), let bytes = try? Data(contentsOf: file, options: .mappedIfSafe) else { reply(socket, 404, "Not Found"); return }
        let headers = "HTTP/1.1 200 OK\r\nContent-Type: \(Self.mime(file))\r\nContent-Length: \(bytes.count)\r\nCache-Control: no-store\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\nCross-Origin-Resource-Policy: same-origin\r\nContent-Security-Policy: frame-ancestors 'self'\r\nConnection: close\r\n\r\n"
        sendAll(socket, Data(headers.utf8))
        if method != "HEAD" { sendAll(socket, bytes) }
    }

    private func reply(_ socket: Int32, _ status: Int, _ reason: String) {
        let data = Data(reason.utf8)
        sendAll(socket, Data("HTTP/1.1 \(status) \(reason)\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: \(data.count)\r\nConnection: close\r\n\r\n".utf8))
        sendAll(socket, data)
    }
    private func sendAll(_ socket: Int32, _ data: Data) {
        data.withUnsafeBytes { raw in
            guard let start = raw.baseAddress else { return }
            var sent = 0
            while sent < data.count {
                let count = send(socket, start.advanced(by: sent), data.count - sent, 0)
                if count <= 0 { return }
                sent += count
            }
        }
    }
    private func failure(_ message: String) -> NSError { NSError(domain: "CubeStudio.LocalLibrary", code: 1, userInfo: [NSLocalizedDescriptionKey: message]) }
}
