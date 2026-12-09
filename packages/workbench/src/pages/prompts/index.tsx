import { type UIEvent, useEffect, useState } from "react";
import { toast } from "sonner";

import { PromptMasonry } from "@workbench/components/prompts/prompt-masonry";
import { FilterGroup, PromptLoading, PromptSearch } from "@workbench/components/prompts/prompt-list-controls";
import { ListEmpty } from "@workbench/components/ui/list-empty";
import { usePromptList } from "@workbench/components/prompts/use-prompt-list";
import { PromptDetailDialog } from "@workbench/components/prompts/prompt-detail-dialog";
import { useCopyText } from "@workbench/hooks/use-copy-text";
import { workbenchMessageOptions } from "@workbench/components/ui/sonner";
import { ALL_PROMPTS_OPTION, type Prompt } from "@workbench/services/api/prompts";
import { savePromptAssets } from "@workbench/services/prompt-assets";
import { usePromptCollectionStore } from "@workbench/stores/use-prompt-collection-store";
import { ImageThumbnail } from "@workbench/components/image-thumbnail";

export default function PromptsPage() {
    const [titleKeyword, setTitleKeyword] = useState("");
    const [selectedCategory, setSelectedCategory] = useState(ALL_PROMPTS_OPTION);
    const [selectedPrompt, setSelectedPrompt] = useState<Prompt | null>(null);
    // 收藏视图只读本地记录，和来源视图共用同一个搜索框。
    const [view, setView] = useState<"sources" | "collected">("sources");
    const collectedItems = usePromptCollectionStore((state) => state.items);
    const removeCollected = usePromptCollectionStore((state) => state.remove);
    const copyText = useCopyText();
    const { query, items: promptItems, categories: promptCategoryOptions, total: totalPrompts } = usePromptList({ keyword: titleKeyword, tags: [], category: selectedCategory });

    useEffect(() => {
        if (query.isError) {
            console.error("[提示词] 读取列表失败", query.error);
            toast.error("获取提示词失败", workbenchMessageOptions.error);
        }
    }, [query.error, query.isError]);

    const savePromptAsset = async (item: Prompt) => {
        try {
            const result = await savePromptAssets(item);
            if (result.imageFailed) toast.warning("文本已加入，封面图片暂时无法保存。", workbenchMessageOptions.warning);
            else toast.success("已加入我的资产", workbenchMessageOptions.success);
        } catch (error) {
            console.error("[提示词] 加入资产失败", error);
            toast.error("暂时无法保存素材，请重试。", workbenchMessageOptions.error);
        }
    };

    const handleListScroll = (event: UIEvent<HTMLDivElement>) => {
        const target = event.currentTarget;
        if (query.hasNextPage && !query.isFetchingNextPage && target.scrollTop + target.clientHeight >= target.scrollHeight - 160) void query.fetchNextPage();
    };

    return (
        <div className="flex h-full flex-col overflow-hidden bg-background text-stone-800 dark:text-stone-100">
            <main className="min-h-0 flex-1 overflow-y-auto bg-background bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] px-4 py-6 [background-size:16px_16px] sm:px-6 lg:py-8 dark:bg-[radial-gradient(rgba(245,245,244,.16)_1px,transparent_1px)]" onScroll={handleListScroll}>
                <div className="mx-auto max-w-7xl">
                    <div className="text-center">
                        <h1 className="text-2xl font-semibold text-stone-950 dark:text-stone-100">提示词中心</h1>
                        <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">{`当前共 ${totalPrompts} 条提示词`}</p>
                    </div>
                    <div className="mt-6 flex justify-center gap-1">
                        {([["sources", "全部来源"], ["collected", `我的收藏 ${collectedItems.length}`]] as const).map(([value, label]) => (
                            <button key={value} type="button" onClick={() => setView(value)}
                                className={`cursor-pointer rounded-full px-3.5 py-1.5 text-sm transition ${view === value ? "bg-foreground/[0.08] font-medium text-foreground" : "text-muted-foreground hover:bg-foreground/[0.045] hover:text-foreground"}`}>
                                {label}
                            </button>
                        ))}
                    </div>
                    {view === "collected" ? (
                        <div className="mt-6 min-w-0">
                            <PromptSearch value={titleKeyword} onChange={setTitleKeyword} placeholder="搜索标题、内容或标签" />
                            <div className="mt-5 grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
                                {collectedItems
                                    .filter((item) => !titleKeyword.trim() || `${item.title} ${item.prompt} ${item.tags.join(" ")}`.toLowerCase().includes(titleKeyword.trim().toLowerCase()))
                                    .map((item) => (
                                        <div key={item.id} className="group relative rounded-xl border border-border p-2 transition hover:border-primary/60">
                                            {item.coverKey ? <ImageThumbnail storageKey={item.coverKey} alt={item.title} className="mb-2 aspect-square w-full rounded-lg object-cover" /> : null}
                                            <div className="line-clamp-2 text-sm font-medium leading-5">{item.prompt}</div>
                                            <div className="mt-1 line-clamp-2 text-xs text-muted-foreground">{item.title}</div>
                                            <div className="mt-2 flex items-center gap-2 text-[11px] text-muted-foreground">
                                                <span className="min-w-0 flex-1 truncate">{item.useCount > 1 ? `用过 ${item.useCount} 次` : item.model}</span>
                                                <div className="flex shrink-0 gap-1">
                                                    <button type="button" className="cursor-pointer rounded px-1.5 py-0.5 whitespace-nowrap transition hover:bg-muted" onClick={() => void copyText(item.prompt, "提示词已复制")}>复制</button>
                                                    <button type="button" className="cursor-pointer rounded px-1.5 py-0.5 whitespace-nowrap transition hover:bg-muted hover:text-destructive" onClick={() => { removeCollected(item.id); toast.success("已取消收藏", workbenchMessageOptions.success); }}>删除</button>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                            </div>
                            {!collectedItems.length && <ListEmpty className="py-16" text="还没有收藏，在创作页的生成记录上点「收藏」即可" />}
                        </div>
                    ) : (
                    <div className="mt-6 min-w-0">
                        <PromptSearch value={titleKeyword} onChange={setTitleKeyword} placeholder="搜索标题、内容或标签" />
                        <div className="mt-4"><FilterGroup label="分类" options={promptCategoryOptions} selected={[selectedCategory]} onChange={setSelectedCategory} /></div>
                        <section className="min-w-0">
                            {query.isLoading ? <PromptLoading className="h-60" /> : <div className="mt-5">
                                <PromptMasonry items={promptItems} onOpen={setSelectedPrompt} onCopy={(item) => copyText(item.prompt, "提示词已复制")} onSave={(item) => void savePromptAsset(item)} />
                                {!promptItems.length && <ListEmpty className="py-16" text="没有找到匹配的提示词" />}
                            </div>}
                            <div className="mt-6 text-center text-xs text-stone-500 dark:text-stone-400">{query.isFetchingNextPage ? "加载中..." : query.hasNextPage ? "继续向下滚动加载更多" : promptItems.length > 0 ? "已经到底了" : null}</div>
                        </section>
                    </div>
                    )}
                </div>
            </main>

            <PromptDetailDialog prompt={selectedPrompt} onClose={() => setSelectedPrompt(null)} onCopy={(prompt) => copyText(prompt, "提示词已复制")} onSaveAsset={savePromptAsset} />
        </div>
    );
}

