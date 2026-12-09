import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { nanoid } from "nanoid";

import { appStateStorage } from "@workbench/services/storage/persist";
import { reportStorageError } from "@workbench/services/storage/status";
import { StorageError } from "@infinite-canvas/shared/storage-data";
import type { CreateLog, CreateKind } from "@workbench/services/create/logs";

/** 收藏的提示词统一去掉首尾空白，重复判断与展示都用同一份文本。 */
export function normalizePrompt(prompt: string) {
    return prompt.trim().replace(/\s+/g, " ");
}

export type PromptCollection = {
    id: string;
    title: string;
    prompt: string;
    kind: CreateKind;
    model: string;
    tags: string[];
    /** 收藏时对应生成记录首图的 storageKey，用于列表缩略图。 */
    coverKey?: string;
    /** 生成参数快照，复用时可还原尺寸、画质与数量。 */
    config?: CreateLog["config"];
    sourceLogId: string;
    createdAt: number;
    usedAt: number;
    useCount: number;
};

const PROMPT_COLLECTION_STORE_KEY = "infinite-canvas-v1:prompt_collection_store";

type PromptDraft = {
    prompt: string;
    kind: CreateKind;
    model: string;
    config?: CreateLog["config"];
    sourceLogId?: string;
};

type PromptCollectionStore = {
    items: PromptCollection[];
    add: (draft: PromptDraft, coverKey?: string) => PromptCollection;
    remove: (id: string) => void;
    update: (id: string, patch: Partial<Pick<PromptCollection, "title" | "tags" | "prompt">>) => void;
    markUsed: (id: string) => void;
    /** 已收藏过这张图时返回原条目，用于按钮显示已收藏态。 */
    findByImage: (coverKey?: string) => PromptCollection | undefined;
    isPromptCollected: (prompt: string) => boolean;
};

function titleOf(prompt: string) {
    const value = normalizePrompt(prompt);
    return value.length > 18 ? `${value.slice(0, 18)}…` : value || "未命名提示词";
}

export const usePromptCollectionStore = create<PromptCollectionStore>()(
    persist<PromptCollectionStore, [], [], Pick<PromptCollectionStore, "items">>(
        (publish, get) => ({
            items: [],
            add: (draft, coverKey) => {
                const prompt = normalizePrompt(draft.prompt);
                // 生图是抽卡式产出，同一提示词的不同图片各自收藏，只拦重复点同一张图。
                const existing = coverKey ? get().findByImage(coverKey) : undefined;
                if (existing) return existing;
                const item: PromptCollection = {
                    id: nanoid(),
                    title: titleOf(prompt),
                    prompt,
                    kind: draft.kind,
                    model: draft.model,
                    tags: [],
                    coverKey,
                    config: draft.config,
                    sourceLogId: draft.sourceLogId ?? "",
                    createdAt: Date.now(),
                    usedAt: Date.now(),
                    useCount: 1,
                };
                publish({ items: [item, ...get().items] });
                return item;
            },
            remove: (id) => publish({ items: get().items.filter((item) => item.id !== id) }),
            update: (id, patch) => publish({
                items: get().items.map((item) => (item.id === id ? { ...item, ...patch, prompt: patch.prompt ? normalizePrompt(patch.prompt) : item.prompt } : item)),
            }),
            markUsed: (id) => publish({
                items: get().items.map((item) => (item.id === id ? { ...item, useCount: item.useCount + 1, usedAt: Date.now() } : item)),
            }),
            findByImage: (coverKey) => coverKey ? get().items.find((item) => item.coverKey === coverKey) : undefined,
            isPromptCollected: (prompt) => {
                const value = normalizePrompt(prompt);
                return get().items.some((item) => item.prompt === value);
            },
        }),
        {
            name: PROMPT_COLLECTION_STORE_KEY,
            storage: createJSONStorage<Pick<PromptCollectionStore, "items">>(() => appStateStorage),
            partialize: (state) => ({ items: state.items }),
            onRehydrateStorage: () => (state, error) => {
                if (error) {
                    console.error("[prompts] restore collection", error);
                    reportStorageError(new StorageError("STORAGE_UNAVAILABLE"));
                }
                if (state) state.items = Array.isArray(state.items) ? state.items : [];
            },
        },
    ),
);
