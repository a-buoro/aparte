import { z } from "zod";

export const notionIdSchema = z
  .string()
  .regex(/^(?:[0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i);

const richTextSchema = z.object({
  type: z.literal("text"),
  text: z.object({
    content: z.string().max(2_000),
  }),
  annotations: z
    .object({
      bold: z.boolean().optional(),
      italic: z.boolean().optional(),
      code: z.boolean().optional(),
      color: z
        .enum([
          "default",
          "gray",
          "brown",
          "orange",
          "yellow",
          "green",
          "blue",
          "purple",
          "pink",
          "red",
        ])
        .optional(),
    })
    .optional(),
});

const richText = z.array(richTextSchema).max(100);

export const notionBlockSchema = z.discriminatedUnion("type", [
  z.object({
    object: z.literal("block"),
    type: z.literal("callout"),
    callout: z.object({
      rich_text: richText,
      icon: z.object({ type: z.literal("emoji"), emoji: z.string().min(1) }),
      color: z.literal("blue_background").optional(),
    }),
  }),
  z.object({
    object: z.literal("block"),
    type: z.literal("heading_2"),
    heading_2: z.object({ rich_text: richText }),
  }),
  z.object({
    object: z.literal("block"),
    type: z.literal("heading_3"),
    heading_3: z.object({ rich_text: richText }),
  }),
  z.object({
    object: z.literal("block"),
    type: z.literal("paragraph"),
    paragraph: z.object({ rich_text: richText }),
  }),
  z.object({
    object: z.literal("block"),
    type: z.literal("bulleted_list_item"),
    bulleted_list_item: z.object({ rich_text: richText }),
  }),
  z.object({
    object: z.literal("block"),
    type: z.literal("to_do"),
    to_do: z.object({
      rich_text: richText,
      checked: z.boolean(),
    }),
  }),
  z.object({
    object: z.literal("block"),
    type: z.literal("toggle"),
    toggle: z.object({ rich_text: richText }),
  }),
]);

export type NotionBlock = z.infer<typeof notionBlockSchema>;

export const notionPublishSchema = z.discriminatedUnion("operation", [
  z.object({
    operation: z.literal("create"),
    parentPageId: notionIdSchema,
    title: z.string().min(1).max(2_000),
  }),
  z.object({
    operation: z.literal("append"),
    blockId: notionIdSchema,
    children: z.array(notionBlockSchema).min(1).max(100),
  }),
]);
