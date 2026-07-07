#!/usr/bin/env python3
"""Render a simple Markdown file to a readable PDF using only stdlib."""

from __future__ import annotations

import argparse
import re
import textwrap
from pathlib import Path


PAGE_WIDTH = 612
PAGE_HEIGHT = 792
MARGIN_X = 54
MARGIN_TOP = 56
MARGIN_BOTTOM = 54


def pdf_escape(value: str) -> str:
    return (
        value.replace("\\", "\\\\")
        .replace("(", "\\(")
        .replace(")", "\\)")
        .replace("\t", "    ")
    )


def sanitize(value: str) -> str:
    replacements = {
        "\u2018": "'",
        "\u2019": "'",
        "\u201c": '"',
        "\u201d": '"',
        "\u2013": "-",
        "\u2014": "-",
        "\u2026": "...",
        "\u2265": ">=",
        "\u2264": "<=",
    }
    for old, new in replacements.items():
        value = value.replace(old, new)
    return value.encode("latin-1", "replace").decode("latin-1")


class PdfDocument:
    def __init__(self, title: str) -> None:
        self.title = sanitize(title)
        self.pages: list[list[str]] = []
        self.current: list[str] = []
        self.y = PAGE_HEIGHT - MARGIN_TOP
        self.page_number = 0
        self.new_page()

    def new_page(self) -> None:
        if self.current:
            self._add_footer()
            self.pages.append(self.current)
        self.page_number += 1
        self.current = []
        self.y = PAGE_HEIGHT - MARGIN_TOP

    def _add_footer(self) -> None:
        footer = f"{self.title} - Page {self.page_number}"
        self._raw_text(footer, "F1", 8, MARGIN_X, 28)

    def _raw_text(self, text: str, font: str, size: int, x: int, y: float) -> None:
        clean = pdf_escape(sanitize(text))
        self.current.append(f"BT /{font} {size} Tf {x} {y:.2f} Td ({clean}) Tj ET")

    def ensure_space(self, height: int) -> None:
        if self.y - height < MARGIN_BOTTOM:
            self.new_page()

    def add_line(
        self,
        text: str,
        *,
        font: str = "F1",
        size: int = 10,
        leading: int = 13,
        x: int = MARGIN_X,
        before: int = 0,
        after: int = 0,
    ) -> None:
        self.ensure_space(before + leading + after)
        self.y -= before
        self._raw_text(text, font, size, x, self.y)
        self.y -= leading + after

    def add_wrapped(
        self,
        text: str,
        *,
        font: str = "F1",
        size: int = 10,
        leading: int = 13,
        x: int = MARGIN_X,
        width: int = 92,
        first_prefix: str = "",
        next_prefix: str = "",
        before: int = 0,
        after: int = 3,
    ) -> None:
        text = sanitize(text).strip()
        if not text:
            self.y -= after
            return
        wrapper = textwrap.TextWrapper(
            width=width,
            initial_indent=first_prefix,
            subsequent_indent=next_prefix,
            break_long_words=False,
            replace_whitespace=False,
        )
        lines = wrapper.wrap(text) or [first_prefix]
        self.ensure_space(before + len(lines) * leading + after)
        self.y -= before
        for line in lines:
            self._raw_text(line, font, size, x, self.y)
            self.y -= leading
        self.y -= after

    def finish(self) -> None:
        if self.current:
            self._add_footer()
            self.pages.append(self.current)
            self.current = []

    def save(self, output: Path) -> None:
        self.finish()
        objects: list[str] = []
        objects.append("<< /Type /Catalog /Pages 2 0 R >>")

        page_object_ids: list[int] = []
        content_object_ids: list[int] = []
        next_object_id = 6
        for _ in self.pages:
            content_object_ids.append(next_object_id)
            page_object_ids.append(next_object_id + 1)
            next_object_id += 2

        kids = " ".join(f"{obj_id} 0 R" for obj_id in page_object_ids)
        objects.append(f"<< /Type /Pages /Kids [{kids}] /Count {len(self.pages)} >>")
        objects.append("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
        objects.append("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>")
        objects.append("<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>")

        for page_ops, content_id, page_id in zip(
            self.pages, content_object_ids, page_object_ids
        ):
            stream = "\n".join(page_ops)
            objects.append(
                f"<< /Length {len(stream.encode('latin-1'))} >>\n"
                f"stream\n{stream}\nendstream"
            )
            objects.append(
                f"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {PAGE_WIDTH} {PAGE_HEIGHT}] "
                f"/Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> "
                f"/Contents {content_id} 0 R >>"
            )

        output.parent.mkdir(parents=True, exist_ok=True)
        with output.open("wb") as handle:
            handle.write(b"%PDF-1.4\n")
            offsets = [0]
            for index, obj in enumerate(objects, start=1):
                offsets.append(handle.tell())
                handle.write(f"{index} 0 obj\n".encode("latin-1"))
                handle.write(obj.encode("latin-1"))
                handle.write(b"\nendobj\n")
            xref = handle.tell()
            handle.write(f"xref\n0 {len(objects) + 1}\n".encode("latin-1"))
            handle.write(b"0000000000 65535 f \n")
            for offset in offsets[1:]:
                handle.write(f"{offset:010d} 00000 n \n".encode("latin-1"))
            handle.write(
                (
                    f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
                    f"startxref\n{xref}\n%%EOF\n"
                ).encode("latin-1")
            )


def strip_inline_markdown(text: str) -> str:
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    text = text.replace("**", "").replace("__", "")
    return text


def render_markdown(markdown: str, output: Path, title: str) -> None:
    pdf = PdfDocument(title=title)
    in_code = False
    code_lang = ""

    for raw_line in markdown.splitlines():
        line = raw_line.rstrip()

        if line.startswith("```"):
            in_code = not in_code
            code_lang = line[3:].strip()
            if in_code and code_lang:
                pdf.add_line(code_lang, font="F2", size=8, leading=10, before=3)
            else:
                pdf.y -= 4
            continue

        if in_code:
            if not line:
                pdf.y -= 5
                continue
            wrapper = textwrap.TextWrapper(
                width=84,
                break_long_words=False,
                replace_whitespace=False,
                subsequent_indent="    ",
            )
            for code_line in wrapper.wrap(line) or [""]:
                pdf.add_line(code_line, font="F3", size=8, leading=10)
            continue

        if not line.strip():
            pdf.y -= 5
            continue

        if line.startswith("# "):
            pdf.add_wrapped(
                strip_inline_markdown(line[2:]),
                font="F2",
                size=20,
                leading=24,
                width=52,
                before=4,
                after=10,
            )
        elif line.startswith("## "):
            pdf.add_wrapped(
                strip_inline_markdown(line[3:]),
                font="F2",
                size=15,
                leading=18,
                width=68,
                before=10,
                after=5,
            )
        elif line.startswith("### "):
            pdf.add_wrapped(
                strip_inline_markdown(line[4:]),
                font="F2",
                size=12,
                leading=15,
                width=78,
                before=7,
                after=3,
            )
        elif line.startswith("|"):
            pdf.add_wrapped(
                line,
                font="F3",
                size=7,
                leading=9,
                width=98,
                after=1,
            )
        elif re.match(r"^\d+\.\s+", line):
            pdf.add_wrapped(
                strip_inline_markdown(line),
                width=88,
                first_prefix="",
                next_prefix="   ",
                after=1,
            )
        elif line.startswith("* ") or line.startswith("- "):
            pdf.add_wrapped(
                strip_inline_markdown(line[2:]),
                width=84,
                first_prefix="* ",
                next_prefix="  ",
                after=1,
            )
        else:
            pdf.add_wrapped(strip_inline_markdown(line), width=92)

    pdf.save(output)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--title", default="Flutter SDK Integration Guide")
    args = parser.parse_args()

    render_markdown(args.source.read_text(encoding="utf-8"), args.output, args.title)


if __name__ == "__main__":
    main()
