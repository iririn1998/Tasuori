import { NonRetriableError } from "@tanstack/offline-transactions";

// チームから外れていて、送り直しても通らない
export class TeamLeftError extends NonRetriableError {
  constructor() {
    super("チームから外れたため、送れませんでした。");
    this.name = "TeamLeftError";
  }
}
