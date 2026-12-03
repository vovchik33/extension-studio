export type PageMode = "branches" | "pullRequests" | "unsupported";
export interface UserStats {
  username: string;
  count: number;
  open: number;
  merged: number;
  declined: number;
  unknown: number;
  comments: number;
  averageComments: number;
}
export interface PageSnapshot {
  mode: PageMode;
  query: string;
  total: number;
  visible: number;
  users: UserStats[];
}
