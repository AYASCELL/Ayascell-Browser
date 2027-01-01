#!/usr/bin/env python3
# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.
"""Build AYASCELL-branded Windows installer assets (stdlib only).

Outputs:
  desktop/changes/toolkit/mozapps/installer/windows/nsis/setup.ico
  desktop/changes/other-licenses/7zstub/firefox/7zSD.Win32.sfx

The SFX stub keeps its original PE code and dialog/string/manifest resources,
replacing only its icon and version information with AYASCELL branding.
"""

from __future__ import annotations

import argparse
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BRANDING_ICON = ROOT / "desktop" / "changes" / "browser" / "branding" / "ayascell" / "firefox64.ico"
SETUP_ICO_OUT = (
    ROOT / "desktop" / "changes" / "toolkit" / "mozapps" / "installer" / "windows" / "nsis" / "setup.ico"
)
SFX_SOURCE = ROOT / "desktop" / "engine" / "other-licenses" / "7zstub" / "firefox" / "7zSD.Win32.sfx"
SFX_OUT = ROOT / "desktop" / "changes" / "other-licenses" / "7zstub" / "firefox" / "7zSD.Win32.sfx"
VERSION_FILE = ROOT / "desktop" / "VERSION"

RT_ICON = 3
RT_GROUP_ICON = 14
RT_VERSION = 16
LANG_EN_US = 1033
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"


def align(value: int, unit: int) -> int:
    return (value + unit - 1) // unit * unit


def pad_to(data: bytearray, unit: int) -> None:
    while len(data) % unit:
        data.append(0)


def parse_ico(data: bytes) -> list[dict]:
    reserved, ico_type, count = struct.unpack_from("<HHH", data, 0)
    if reserved != 0 or ico_type != 1 or count == 0:
        raise ValueError("Invalid ICO header")
    entries = []
    for index in range(count):
        width, height, colors, res, planes, bpp, size, offset = struct.unpack_from(
            "<BBBBHHII", data, 6 + 16 * index
        )
        if offset + size > len(data):
            raise ValueError("ICO entry points outside file")
        entries.append(
            {
                "width": width or 256,
                "height": height or 256,
                "width_byte": width,
                "height_byte": height,
                "colors": colors,
                "planes": planes,
                "bpp": bpp,
                "payload": data[offset : offset + size],
            }
        )
    return entries


def build_setup_ico(entries: list[dict]) -> bytes:
    selected = [
        entry
        for entry in entries
        if not entry["payload"].startswith(PNG_MAGIC) and entry["width"] <= 64 and entry["height"] <= 64
    ]
    if not selected:
        raise ValueError("No DIB icon entries <= 64px found")
    out = bytearray(struct.pack("<HHH", 0, 1, len(selected)))
    offset = 6 + 16 * len(selected)
    for entry in selected:
        payload = entry["payload"]
        out.extend(
            struct.pack(
                "<BBBBHHII",
                entry["width_byte"],
                entry["height_byte"],
                entry["colors"],
                0,
                entry["planes"],
                entry["bpp"],
                len(payload),
                offset,
            )
        )
        offset += len(payload)
    for entry in selected:
        out.extend(entry["payload"])
    return bytes(out)


def build_group_icon(entries: list[dict], start_id: int = 1) -> bytes:
    out = bytearray(struct.pack("<HHH", 0, 1, len(entries)))
    for index, entry in enumerate(entries):
        out.extend(
            struct.pack(
                "<BBBBHHIH",
                entry["width_byte"],
                entry["height_byte"],
                entry["colors"],
                0,
                entry["planes"],
                entry["bpp"],
                len(entry["payload"]),
                start_id + index,
            )
        )
    return bytes(out)


def version_tuple_from_text(text: str) -> tuple[int, int, int, int]:
    parts = [int(part) for part in text.strip().split(".")]
    if len(parts) != 4:
        raise ValueError(f"Expected MAJOR.MINOR.PATCH.BUILD version, got {text!r}")
    return parts[0], parts[1], parts[2], parts[3]


def vs_block(key: str, value: bytes = b"", value_type: int = 0, value_length: int | None = None, children: bytes = b"") -> bytes:
    key_bytes = (key + "\0").encode("utf-16-le")
    if value_length is None:
        value_length = len(value)
    body = bytearray(key_bytes)
    pad_to_value = (4 - ((6 + len(body)) % 4)) % 4
    body.extend(b"\x00" * pad_to_value)
    body.extend(value)
    body.extend(children)
    total = 6 + len(body)
    padding = (4 - total % 4) % 4
    body.extend(b"\x00" * padding)
    total += padding
    return struct.pack("<HHH", total, value_length, value_type) + bytes(body)


def build_version_info(version_text: str) -> bytes:
    version = version_tuple_from_text(version_text)
    major, minor, patch, build = version
    file_ms = (major << 16) | minor
    file_ls = (patch << 16) | build
    fixed = struct.pack(
        "<13I",
        0xFEEF04BD,  # dwSignature
        0x00010000,  # dwStrucVersion
        file_ms,
        file_ls,
        file_ms,
        file_ls,
        0x3F,  # dwFileFlagsMask
        0x0,  # dwFileFlags
        0x00040004,  # dwFileOS: VOS_NT_WINDOWS32
        0x1,  # dwFileType: VFT_APP
        0x0,  # dwFileSubtype
        0x0,  # dwFileDateMS
        0x0,  # dwFileDateLS
    )

    string_values = [
        ("CompanyName", "AYASCELL"),
        ("FileDescription", "AYASCELL Browser Setup"),
        ("FileVersion", version_text),
        ("InternalName", "ayascell-setup.exe"),
        ("LegalCopyright", "AYASCELL"),
        ("OriginalFilename", "AYASCELL-Browser-setup.exe"),
        ("ProductName", "AYASCELL Browser"),
        ("ProductVersion", version_text),
    ]
    string_nodes = b"".join(
        vs_block(key, (value + "\0").encode("utf-16-le"), value_type=1) for key, value in string_values
    )
    string_table = vs_block("040904B0", children=string_nodes)
    string_file_info = vs_block("StringFileInfo", children=string_table)
    translation = vs_block("Translation", struct.pack("<HH", 0x0409, 1200))
    var_file_info = vs_block("VarFileInfo", children=translation)
    return vs_block(
        "VS_VERSION_INFO",
        value=fixed,
        value_type=0,
        value_length=len(fixed),
        children=string_file_info + var_file_info,
    )


def parse_sfx_resources(data: bytes) -> dict:
    if data[:2] != b"MZ":
        raise ValueError("SFX source is not a PE executable")
    pe_offset = struct.unpack_from("<I", data, 0x3C)[0]
    if data[pe_offset : pe_offset + 4] != b"PE\0\0":
        raise ValueError("Invalid PE signature")
    machine, section_count, _, _, _, optional_size, _ = struct.unpack_from("<HHIIIHH", data, pe_offset + 4)
    optional_offset = pe_offset + 24
    magic = struct.unpack_from("<H", data, optional_offset)[0]
    if magic not in (0x10B, 0x20B):
        raise ValueError(f"Unsupported optional header magic {magic:#x}")
    section_table = optional_offset + optional_size
    rsrc_section = None
    for index in range(section_count):
        entry_offset = section_table + 40 * index
        name = data[entry_offset : entry_offset + 8].rstrip(b"\0").decode("ascii", "replace")
        if name == ".rsrc":
            virtual_size, virtual_address, raw_size, raw_pointer = struct.unpack_from(
                "<IIII", data, entry_offset + 8
            )
            rsrc_section = {
                "header_offset": entry_offset,
                "virtual_size": virtual_size,
                "virtual_address": virtual_address,
                "raw_size": raw_size,
                "raw_pointer": raw_pointer,
            }
            break
    if not rsrc_section:
        raise ValueError("No .rsrc section found in SFX stub")

    raw_pointer = rsrc_section["raw_pointer"]
    raw_size = rsrc_section["raw_size"]
    virtual_address = rsrc_section["virtual_address"]
    resources: dict[tuple[int, int, int], bytes] = {}

    def resource_offset(rva: int) -> int:
        return raw_pointer + (rva - virtual_address)

    def walk_directory(offset: int, depth: int, path: tuple[int, ...]) -> None:
        _, _, _, _, named_count, id_count = struct.unpack_from("<IIHHHH", data, offset)
        if named_count:
            raise ValueError("Named resource entries are not supported in this SFX stub")
        position = offset + 16
        for _ in range(id_count):
            name_id, target = struct.unpack_from("<II", data, position)
            position += 8
            if target & 0x80000000:
                if depth >= 2:
                    raise ValueError("Unexpected resource directory depth")
                walk_directory(raw_pointer + (target & 0x7FFFFFFF), depth + 1, path + (name_id,))
            else:
                if depth != 2:
                    raise ValueError("Unexpected resource leaf depth")
                data_rva, size, _, _ = struct.unpack_from("<IIII", data, raw_pointer + target)
                data_offset = resource_offset(data_rva)
                if data_offset + size > len(data):
                    raise ValueError("Resource data outside file")
                resources[path + (name_id,)] = data[data_offset : data_offset + size]

    walk_directory(raw_pointer, 0, ())
    return {
        "resources": resources,
        "pe_offset": pe_offset,
        "optional_offset": optional_offset,
        "section": rsrc_section,
        "section_table": section_table,
        "section_count": section_count,
    }


def serialize_resources(resources: dict, rsrc_va: int, file_alignment: int) -> bytes:
    tree: dict[int, dict[int, dict[int, bytes]]] = {}
    for (res_type, res_id, lang_id), payload in resources.items():
        tree.setdefault(res_type, {}).setdefault(res_id, {})[lang_id] = payload

    buffer = bytearray()
    dir_offsets: dict[tuple[int, ...], tuple[int, list[int]]] = {}
    entry_offsets: dict[tuple[int, ...], int] = {}
    data_offsets: dict[tuple[int, ...], tuple[int, int]] = {}

    def reserve_directory(node: dict, path: tuple[int, ...], depth: int) -> None:
        keys = sorted(node)
        offset = len(buffer)
        buffer.extend(b"\x00" * (16 + 8 * len(keys)))
        dir_offsets[path] = (offset, keys)
        if depth < 2:
            for key in keys:
                reserve_directory(node[key], path + (key,), depth + 1)
        else:
            for key in keys:
                entry_offset = len(buffer)
                buffer.extend(b"\x00" * 16)
                entry_offsets[path + (key,)] = entry_offset

    reserve_directory(tree, (), 0)
    for key in sorted(resources):
        pad_to(buffer, 4)
        offset = len(buffer)
        payload = resources[key]
        buffer.extend(payload)
        data_offsets[key] = (offset, len(payload))

    for path, (offset, keys) in dir_offsets.items():
        depth = len(path)
        struct.pack_into("<IIHHHH", buffer, offset, 0, 0, 0, 0, 0, len(keys))
        position = offset + 16
        for key in keys:
            child_path = path + (key,)
            if depth < 2:
                target = dir_offsets[child_path][0]
                struct.pack_into("<II", buffer, position, key, 0x80000000 | target)
            else:
                struct.pack_into("<II", buffer, position, key, entry_offsets[child_path])
            position += 8

    for path, entry_offset in entry_offsets.items():
        data_offset, size = data_offsets[path]
        struct.pack_into("<IIII", buffer, entry_offset, rsrc_va + data_offset, size, 0, 0)

    while len(buffer) % file_alignment:
        buffer.append(0)
    return bytes(buffer)


def compute_pe_checksum(data: bytearray, checksum_offset: int) -> int:
    copy = bytearray(data)
    copy[checksum_offset : checksum_offset + 4] = b"\x00\x00\x00\x00"
    if len(copy) % 2:
        copy.append(0)
    total = 0
    for offset in range(0, len(copy), 2):
        total += struct.unpack_from("<H", copy, offset)[0]
    while total >> 16:
        total = (total & 0xFFFF) + (total >> 16)
    return (total + len(data)) & 0xFFFFFFFF


def brand_sfx(source_data: bytes, icon_entries: list[dict], version_text: str) -> bytes:
    parsed = parse_sfx_resources(source_data)
    resources = parsed["resources"]
    resources = {
        key: payload
        for key, payload in resources.items()
        if key[0] not in (RT_ICON, RT_GROUP_ICON, RT_VERSION)
    }
    for index, entry in enumerate(icon_entries):
        resources[(RT_ICON, index + 1, LANG_EN_US)] = entry["payload"]
    resources[(RT_GROUP_ICON, 1, LANG_EN_US)] = build_group_icon(icon_entries)
    resources[(RT_VERSION, 1, LANG_EN_US)] = build_version_info(version_text)

    optional_offset = parsed["optional_offset"]
    section_alignment, file_alignment = struct.unpack_from("<II", source_data, optional_offset + 32)
    section = parsed["section"]
    rsrc_va = section["virtual_address"]
    raw_pointer = section["raw_pointer"]
    raw_size = section["raw_size"]

    rsrc_blob = serialize_resources(resources, rsrc_va, file_alignment)
    new_virtual_size = len(rsrc_blob)
    new_raw_size = align(len(rsrc_blob), file_alignment)
    output = bytearray(
        source_data[:raw_pointer]
        + rsrc_blob
        + b"\x00" * (new_raw_size - len(rsrc_blob))
        + source_data[raw_pointer + raw_size :]
    )

    section_header = section["header_offset"]
    struct.pack_into("<I", output, section_header + 8, new_virtual_size)
    struct.pack_into("<I", output, section_header + 16, new_raw_size)
    struct.pack_into("<I", output, optional_offset + 56, align(rsrc_va + new_virtual_size, section_alignment))
    checksum_offset = optional_offset + 64
    struct.pack_into("<I", output, checksum_offset, 0)
    struct.pack_into("<I", output, checksum_offset, compute_pe_checksum(output, checksum_offset))
    return bytes(output)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--icon", type=Path, default=BRANDING_ICON)
    parser.add_argument("--setup-ico", type=Path, default=SETUP_ICO_OUT)
    parser.add_argument("--sfx-source", type=Path, default=SFX_SOURCE)
    parser.add_argument("--sfx-out", type=Path, default=SFX_OUT)
    parser.add_argument("--version-file", type=Path, default=VERSION_FILE)
    args = parser.parse_args()

    icon_entries = parse_ico(args.icon.read_bytes())
    setup_ico = build_setup_ico(icon_entries)
    args.setup_ico.parent.mkdir(parents=True, exist_ok=True)
    args.setup_ico.write_bytes(setup_ico)
    print(f"Wrote {args.setup_ico.relative_to(ROOT)} ({len(setup_ico)} B, {len(parse_ico(setup_ico))} DIB sizes)")

    version_text = args.version_file.read_text(encoding="utf-8").strip()
    source_data = args.sfx_source.read_bytes()
    branded = brand_sfx(source_data, icon_entries, version_text)
    args.sfx_out.parent.mkdir(parents=True, exist_ok=True)
    args.sfx_out.write_bytes(branded)
    print(
        f"Wrote {args.sfx_out.relative_to(ROOT)} ({len(source_data)} B -> {len(branded)} B, "
        f"version {version_text})"
    )


if __name__ == "__main__":
    main()
