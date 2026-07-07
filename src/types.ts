export interface DomainGroup {
  id: string;
  name: string;
  domains: string[];
  keywords: string[];
  tags: string[];
  active: boolean;
  color?: string;
}
