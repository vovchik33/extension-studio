export interface DomainGroup {
  id: string;
  name: string;
  domains: string[];
  tags: string[];
  active: boolean;
  color?: string;
}
