import json
import sys
from pathlib import Path
from zipfile import ZipFile
from xml.etree import ElementTree


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "hsk_vocab" / "sentences.ods"
OUTPUT = ROOT / "hsk_vocab" / "sentences.json"
NAMESPACES = {
    "office": "urn:oasis:names:tc:opendocument:xmlns:office:1.0",
    "table": "urn:oasis:names:tc:opendocument:xmlns:table:1.0",
    "text": "urn:oasis:names:tc:opendocument:xmlns:text:1.0",
}


def read_cell(cell):
    return " ".join(
        "".join(paragraph.itertext())
        for paragraph in cell.findall("text:p", NAMESPACES)
    ).strip()


def main():
    with ZipFile(SOURCE) as spreadsheet:
        document = ElementTree.fromstring(spreadsheet.read("content.xml"))

    sheet = next(
        (
            table
            for table in document.findall(".//table:table", NAMESPACES)
            if table.get(f"{{{NAMESPACES['table']}}}name") == "sentences"
        ),
        None,
    )
    if sheet is None:
        raise ValueError("The ODS file does not contain a 'sentences' sheet.")

    rows = sheet.findall("table:table-row", NAMESPACES)
    if not rows:
        raise ValueError("The ODS 'sentences' sheet is empty.")

    header = [read_cell(cell) for cell in rows[0].findall("table:table-cell", NAMESPACES)]
    expected_header = ["Characters", "Pinyin", "Meaning", "HSK average"]
    if header[:4] != expected_header:
        raise ValueError(f"Unexpected sentence spreadsheet columns: {header[:4]!r}")

    sentences = []
    skipped_rows = 0
    for row_number, row in enumerate(rows[1:], start=2):
        cells = [read_cell(cell) for cell in row.findall("table:table-cell", NAMESPACES)]
        if not any(cells):
            continue
        if len(cells) < 4:
            skipped_rows += 1
            continue

        characters, pinyin, english, average = cells[:4]
        try:
            hsk_average = float(average)
        except ValueError:
            skipped_rows += 1
            continue

        if not characters or not pinyin or not english:
            skipped_rows += 1
            continue

        sentences.append(
            {
                "characters": characters,
                "pinyin": pinyin,
                "english": english,
                "hskAverage": hsk_average,
            }
        )

    if not sentences:
        raise ValueError("No usable sentence rows were found in the ODS file.")

    OUTPUT.write_text(
        json.dumps({"version": 1, "sentences": sentences}, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(f"Converted {len(sentences)} sentences to {OUTPUT.relative_to(ROOT)}.")
    if skipped_rows:
        print(f"Skipped {skipped_rows} malformed or incomplete rows.", file=sys.stderr)


if __name__ == "__main__":
    main()
