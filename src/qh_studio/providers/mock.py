from hashlib import sha256
from struct import pack
from zlib import compress, crc32


def png(color):
    def chunk(kind, data):
        return pack(">I", len(data)) + kind + data + pack(">I", crc32(kind + data))

    header = pack(">IIBBBBB", 96, 96, 8, 2, 0, 0, 0)
    pixels = (b"\0" + color * 96) * 96
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", compress(pixels)) + chunk(b"IEND", b"")


def avi(color):
    def chunk(kind, data):
        return kind + pack("<I", len(data)) + data + b"\0" * (len(data) % 2)

    width, height, frames, fps = 64, 64, 8, 8
    size = width * height * 3
    main = pack("<14I", 1000000 // fps, size * fps, 0, 0, frames, 0, 1, size, width, height, 0, 0, 0, 0)
    stream = pack("<4s4sIHH8I4h", b"vids", b"DIB ", 0, 0, 0, 0, 1, fps, 0, frames, size, 0xffffffff, 0, 0, 0, width, height)
    bitmap = pack("<IiiHHIIiiII", 40, width, height, 1, 24, 0, size, 0, 0, 0, 0)
    header = chunk(b"LIST", b"hdrl" + chunk(b"avih", main)
                   + chunk(b"LIST", b"strl" + chunk(b"strh", stream) + chunk(b"strf", bitmap)))
    pixels = b"".join(chunk(b"00db", bytes((color[2], color[1], (color[0] + index * 8) % 256)) * (width * height))
                      for index in range(frames))
    return chunk(b"RIFF", b"AVI " + header + chunk(b"LIST", b"movi" + pixels))


def render(modality, prompt):
    color = sha256(prompt.encode()).digest()[:3]
    if modality == "image":
        return png(color), "image/png"
    if modality == "video":
        return avi(color), "video/x-msvideo"
    return f"Synthetic fixture output\n\n{prompt}\n".encode(), "text/plain"
