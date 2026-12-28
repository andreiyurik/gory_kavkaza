export interface TextBlock {
  kind: "paragraph" | "list";
  lines: string[];
}

export interface ListSection {
  title: string;
  items: string[];
}

const listLine = /^[—–-]\s*(.+)$/;

export const textBlocks = (lines: string[]) =>
  lines.reduce<TextBlock[]>((blocks, line) => {
    const item = listLine.exec(line)?.[1];
    const last = blocks.at(-1);
    if (item && last?.kind === "list") last.lines.push(item);
    else blocks.push({ kind: item ? "list" : "paragraph", lines: [item ?? line] });
    return blocks;
  }, []);

export const listSections = (title: string, items: string[]) =>
  items
    .reduce<ListSection[]>(
      (sections, item) => {
        if (item.endsWith(":")) sections.push({ title: item.slice(0, -1), items: [] });
        else sections[sections.length - 1].items.push(item);
        return sections;
      },
      [{ title, items: [] }],
    )
    .filter((section) => section.items.length);
