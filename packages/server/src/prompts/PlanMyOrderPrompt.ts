import { z } from "zod";
import type { Prompt } from "./Prompt";

const PLAN_STEPS = [
  "Confirm the timeline, household size and budget with the user.",
  "Turn the list or meals into ingredients, with quantities for that time span.",
  "Call get_cart first, and treat what is already in it as owned.",
  "Call search_products for each ingredient and pick by unit price, in stock.",
  "Call list_coupons with the chosen product IDs, and prefer products whose coupon makes them cheaper.",
  "Call estimate_order with the chosen items and coupons. Show the proposed cart with the breakdown: regular total, member savings, coupon savings, estimated total, and the coupons that are not counted. Store-wide promotions show up only in the store's cart. Flag it if the estimate is over budget. estimate_order takes up to 30 items per call.",
];

const FILL_STEPS = [
  "Stop and wait for the user's yes. Do not call add_to_cart or clip_coupons before then.",
  "Call add_to_cart for each item.",
  "Call clip_coupons for the coupons that match the items you added. Clip in batches of up to 10 coupon IDs. Clipping is paced about one coupon per second.",
  "Call get_cart again and present the store's final numbers as the same breakdown: regular total, member savings, coupon savings, estimated total. Say that this never checks out: the user reviews the cart and checks out on the store's site. End with the breakdown.",
];

/** Read-only mode hides the write tools, so the plan ends with a list the user follows on the site. */
const READ_ONLY_STEPS = [
  "Read-only mode is on, so you can't add to the cart or clip coupons. Give the user the plan as a shopping list: each product with its name and quantity, and the coupons to clip on the store's site. Say that this never checks out: the user adds the items, clips the coupons and checks out on the store's site. End with the breakdown.",
];

/** Walks Claude through planning a grocery order and filling the cart after the user approves it. */
export class PlanMyOrderPrompt implements Prompt {
  readonly name = "plan_my_order";
  readonly description =
    "Plan a grocery order from a list or meals, find the best prices and coupons, and fill the cart after you approve it.";
  constructor(private readonly readOnly = false) {}

  readonly args = {
    list_or_meal: z.string().describe("A shopping list, or the meals to cook"),
    lasts: z.string().describe("How long it should last, such as 'one week'"),
    household_size: z.string().describe("How many people are eating"),
    budget: z.string().optional().describe("Spending limit, if any"),
  };

  render(args: Record<string, string | undefined>): string {
    const lines = [
      "If any tool fails, call connection_status first and tell the user what to do: open the store's site in Chrome and log in.",
      "",
      "Plan a grocery order for the user.",
      `List or meals: ${args.list_or_meal}`,
      `Lasts: ${args.lasts}`,
      `Household size: ${args.household_size}`,
    ];
    if (args.budget) lines.push(`Budget: ${args.budget}`);
    lines.push("", "Follow these steps in order.");
    const steps = [...PLAN_STEPS, ...(this.readOnly ? READ_ONLY_STEPS : FILL_STEPS)];
    steps.forEach((step, index) => lines.push(`${index + 1}. ${step}`));
    return lines.join("\n");
  }
}
