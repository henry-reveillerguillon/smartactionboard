import { Action } from '@/types/action';

export const initialActions: Action[] = [
  {
    id: 1,
    category: "STOCK",
    title: "Risk of Stockout",
    subtitle: "Slim Jeans Size 38 - 2 items left",
    reason: "Top 5 bestsellers this week. Rain predicted tomorrow.",
    instruction: "Retrieve the last 2 units from the backroom and display them on the entrance table.",
    status: "pending",
    tags: ["Urgent", "High Impact"]
  },
  {
    id: 2,
    category: "CLIENT",
    title: "VIP Visit",
    subtitle: "Mrs. Martin - 10:00 AM",
    reason: "Loyal customer coming for Click & Collect pickup.",
    instruction: "Prepare her order and suggest the matching scarf (Ref 45-X).",
    status: "pending",
    tags: ["High Impact"]
  },
  {
    id: 3,
    category: "MERCH",
    title: "Zone Underperformance",
    subtitle: "Bath Section",
    reason: "Sales are down -15% vs last week in this zone.",
    instruction: "Check pricing labels and tidy up the gondola head.",
    status: "pending"
  }
];
