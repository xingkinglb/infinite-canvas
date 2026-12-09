import { Fragment, useMemo, useState } from "react";
import { toast } from "sonner";
import { Dialog } from "radix-ui";
import { ImageIcon, Star, X } from "lucide-react";

import { PromptSearch } from "@workbench/components/prompts/prompt-list-controls";
import { ListEmpty } from "@workbench/components/ui/list-empty";
import { workbenchMessageOptions } from "@workbench/components/ui/sonner";
import { ImageThumbnail } from "@workbench/components/image-thumbnail";
import { useCopyText } from "@workbench/hooks/use-copy-text";
import { usePromptCollectionStore, type PromptCollection } from "@workbench/stores/use-prompt-collection-store";

export default function CollectionsPage() {
    const items = usePromptCollectionStore((state) => state.items);
    const remove = usePromptCollectionStore((state) => state.remove);
    const [keyword, setKeyword] = useState("");
    const [detail, setDetail] = useState<PromptCollection | null>(null);
    const copyText = useCopyText();
    const visible = items.filter((item) => !keyword.trim() || `${item.title} ${item.prompt} ${item.tags.join(" ")}`.toLowerCase().includes(keyword.trim().toLowerCase()));
    // 抽卡式收藏会把同一提示词的多张图分开存，列表按提示词分组，组内多图横向排列。
    const groups = useMemo(() => {
        const map = new Map<string, PromptCollection[]>();
        for (const item of visible) map.set(item.prompt, [...(map.get(item.prompt) ?? []), item]);
        return [...map.entries()];
    }, [visible]);

    return (
        <div className="flex h-full flex-col overflow-hidden bg-background">
            <main className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6 lg:py-8">
                <div className="mx-auto max-w-7xl">
                    <div className="text-center">
                        <h1 className="text-2xl font-semibold">提示词收藏</h1>
                        <p className="mt-1 text-sm text-muted-foreground">{`${groups.length} 组提示词 · ${items.length} 张图，生成记录上点星标即可收入这里`}</p>
                    </div>
                    <div className="mt-6"><PromptSearch value={keyword} onChange={setKeyword} placeholder="搜索标题、内容或标签" /></div>
                    <div className="mt-5 space-y-6">
                        {groups.map(([prompt, group]) => (
                            <section key={prompt}>
                                <p className="mb-2 line-clamp-2 text-sm text-muted-foreground">{prompt}</p>
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                                    {group.map((item) => (
                                        <div key={item.id} className="group relative cursor-zoom-in overflow-hidden rounded-xl border border-border transition hover:border-primary/60">
                                            <button type="button" className="block w-full cursor-zoom-in text-left" onClick={() => setDetail(item)} aria-label={`查看 ${item.title}`}>
                                                <div className="aspect-square w-full bg-muted">
                                                    {item.coverKey ? <ImageThumbnail storageKey={item.coverKey} alt={item.title} className="size-full object-cover" /> : <div className="grid size-full place-items-center text-muted-foreground"><ImageIcon className="size-6" /></div>}
                                                </div>
                                                <div className="p-2">
                                                    <div className="line-clamp-1 text-[11px] text-muted-foreground">{item.model}</div>
                                                </div>
                                            </button>
                                            <button type="button" aria-label="取消收藏" onClick={() => { remove(item.id); toast.success("已取消收藏", workbenchMessageOptions.success); }}
                                                className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-background/85 text-primary opacity-0 backdrop-blur transition group-hover:opacity-100 focus-visible:opacity-100">
                                                <Star className="size-4 fill-current" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </section>
                        ))}
                    </div>
                    {!visible.length && <ListEmpty className="py-16" text={items.length ? "没有找到匹配的提示词" : "还没有收藏，在创作页的生成记录上点星标即可"} />}
                </div>
            </main>

            <Dialog.Root open={Boolean(detail)} onOpenChange={(open) => { if (!open) setDetail(null); }}>
                <Dialog.Portal>
                    <Dialog.Overlay className="fixed inset-0 z-[1000] bg-black/60" />
                    <Dialog.Content aria-describedby={undefined} data-canvas-no-zoom
                        className="fixed left-1/2 top-1/2 z-[1000] w-[calc(100%-16px)] max-w-[880px] -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-xl bg-background shadow-xl outline-none">
                        {detail ? <div className="grid max-h-[86dvh] gap-0 overflow-y-auto sm:grid-cols-[minmax(0,1fr)_320px]">
                            <div className="bg-muted">
                                {detail.coverKey
                                    ? <ImageThumbnail storageKey={detail.coverKey} alt={detail.title} className="max-h-[86dvh] w-full object-contain" />
                                    : <div className="grid aspect-square w-full place-items-center text-muted-foreground"><ImageIcon className="size-10" /></div>}
                            </div>
                            <div className="flex min-w-0 flex-col gap-4 p-5">
                                <div>
                                    <Dialog.Title className="text-base font-semibold">提示词详情</Dialog.Title>
                                    <p className="mt-1 text-xs text-muted-foreground">{`收藏于 ${new Date(detail.createdAt).toLocaleString("zh-CN", { hour12: false })}`}</p>
                                </div>
                                <div>
                                    <div className="mb-1 text-xs font-medium text-muted-foreground">提示词</div>
                                    <p className="whitespace-pre-wrap break-words rounded-lg bg-muted/60 p-2.5 text-sm leading-6">{detail.prompt}</p>
                                </div>
                                <div>
                                    <div className="mb-1 text-xs font-medium text-muted-foreground">参数</div>
                                    <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-xs">
                                        <dt className="text-muted-foreground">类型</dt><dd>{detail.kind === "image" ? "图片" : detail.kind === "video" ? "视频" : "音频"}</dd>
                                        <dt className="text-muted-foreground">模型</dt><dd className="break-all">{detail.model || "—"}</dd>
                                        {Object.entries(detail.config as Record<string, unknown> ?? {}).map(([key, value]) => value === undefined || value === "" ? null : (
                                            <Fragment key={key}>
                                                <dt className="text-muted-foreground">{PARAM_LABELS[key] ?? key}</dt>
                                                <dd className="break-all">{String(value)}</dd>
                                            </Fragment>
                                        ))}
                                        <dt className="text-muted-foreground">使用次数</dt><dd>{detail.useCount}</dd>
                                    </dl>
                                </div>
                                <div className="mt-auto flex gap-2">
                                    <button type="button" className="flex-1 cursor-pointer rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground transition hover:opacity-90" onClick={() => void copyText(detail.prompt, "提示词已复制")}>复制提示词</button>
                                    <button type="button" className="cursor-pointer rounded-lg border border-border px-3 py-2 text-sm transition hover:bg-muted hover:text-destructive" onClick={() => { remove(detail.id); setDetail(null); toast.success("已取消收藏", workbenchMessageOptions.success); }}>删除</button>
                                </div>
                            </div>
                        </div> : null}
                        <Dialog.Close aria-label="关闭" className="absolute right-2 top-2 grid size-8 cursor-pointer place-items-center rounded-full bg-background/85 text-foreground/70 backdrop-blur transition hover:text-foreground">
                            <X className="size-4" />
                        </Dialog.Close>
                    </Dialog.Content>
                </Dialog.Portal>
            </Dialog.Root>
        </div>
    );
}

const PARAM_LABELS: Record<string, string> = {
    model: "文本模型",
    imageModel: "图片模型",
    quality: "画质",
    size: "尺寸",
    count: "数量",
    videoModel: "视频模型",
    vquality: "视频画质",
    videoSeconds: "时长",
    videoGenerateAudio: "生成音频",
    videoWatermark: "水印",
    videoMode: "模式",
    audioModel: "音频模型",
    audioVoice: "音色",
    audioFormat: "格式",
    audioSpeed: "速度",
};
