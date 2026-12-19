/**
 * Chrome Extension API Type Declarations
 * For proper TypeScript support in Chrome extensions
 */

declare namespace chrome {
  namespace identity {
    interface GetAuthTokenDetails {
      interactive?: boolean;
      account?: { id?: string };
      scopes?: string[];
    }

    interface GetAuthTokenResult {
      token?: string;
    }

    interface RemoveCachedAuthTokenDetails {
      token: string;
    }

    function getAuthToken(
      details: GetAuthTokenDetails,
      callback: (result: string | GetAuthTokenResult) => void
    ): void;

    function removeCachedAuthToken(
      details: RemoveCachedAuthTokenDetails,
      callback?: () => void
    ): void;
  }

  namespace storage {
    namespace local {
      function get(
        keys: string | string[] | { [key: string]: any } | null,
        callback: (items: { [key: string]: any }) => void
      ): void;

      function set(items: { [key: string]: any }, callback?: () => void): void;

      function remove(keys: string | string[], callback?: () => void): void;
    }
  }

  namespace runtime {
    const lastError: { message?: string } | undefined;
  }
}
