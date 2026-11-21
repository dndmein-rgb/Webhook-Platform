import "express";

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
      };

      apiKey?: {
        id: string;
        projectId: string;
        scopes: readonly string[];
      };

      project?: {
        id: string;
        name: string;
      };
    }
  }
}

export {};
