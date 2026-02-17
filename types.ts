
export interface JobSource {
  uri: string;
  title: string;
}

export interface JobListing {
  id: string;
  title: string;
  company: string;
  location: string;
  description: string;
  url: string;
  score: number;
  matchReason: string;
  sources?: JobSource[];
}

export interface UserPreferences {
  companyName: string;
  jobTitle: string;
  location: string;
  notificationMethod: 'email' | 'telegram';
  notificationHandle: string;
}

export interface AnalysisResult {
  jobs: JobListing[];
}
