import OpenAI from "openai";
import { z } from "zod";

// Touch but don't call — make bundler include these
export const _ai_touch = typeof OpenAI;
export const _zod_touch = z.object({}).shape;
