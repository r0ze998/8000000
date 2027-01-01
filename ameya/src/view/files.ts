/** 控えを手元へ書き出す。公開ページ（claude.ai のアーティファクト）では、ダウンロードはこの窓口を通す */
interface Downloads { save(f: { filename: string; data: Blob }): Promise<unknown> }
export async function keep(filename: string, data: Blob) {
  const host = (window as unknown as { claude?: { use?(name: string): Promise<unknown> } }).claude; if (host?.use) { const d = (await host.use('downloads')) as Downloads | null; if (!d) throw new Error('downloads'); await d.save({ filename, data }); return; }
  const a = document.createElement('a'), url = URL.createObjectURL(data); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 30000);
}
