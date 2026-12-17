export const statusLabels = {
  new: "Новый сигнал",
  awaiting_approval: "Нужно решение",
  approved: "Действие в работе",
  resolved: "Устранено",
  rejected: "Отклонено",
} as const;

export const severityLabels = {
  critical: "Критичный",
  high: "Высокий",
  medium: "Средний",
} as const;

export function formatDate(value: Date | string, withTime = true) {
  const date = value instanceof Date ? value : new Date(value);
  return new Intl.DateTimeFormat("ru-RU", {
    day: "2-digit",
    month: "short",
    hour: withTime ? "2-digit" : undefined,
    minute: withTime ? "2-digit" : undefined,
  }).format(date);
}

export function formatSla(value: Date | string, status: string) {
  if (status === "resolved") return "Цикл закрыт";
  const diff = new Date(value).getTime() - Date.now();
  const absolute = Math.abs(diff);
  const hours = Math.floor(absolute / 3_600_000);
  const minutes = Math.max(1, Math.floor((absolute % 3_600_000) / 60_000));
  const text = hours > 0 ? `${hours} ч ${minutes} мин` : `${minutes} мин`;
  return diff < 0 ? `Просрочено на ${text}` : `SLA · ${text}`;
}

export function downloadCsv(filename: string, rows: string[][]) {
  const escape = (value: string) => `"${value.replaceAll('"', '""')}"`;
  const content = `\uFEFF${rows.map((row) => row.map(escape).join(";")).join("\n")}`;
  const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}
