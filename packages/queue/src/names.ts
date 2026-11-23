export const QUEUE_NAMES = {
  delivery: "webhook-delivery",
} as const;

export type QueueName = (typeof QUEUE_NAMES)[keyof typeof QUEUE_NAMES];
