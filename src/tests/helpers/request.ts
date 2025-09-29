import { Platform, Workspace } from "@gen/prisma";
import { app } from "@/index";
import { spyOn } from "bun:test";
import { CryptoService } from "@/crypto/crypto.service";
import { AuthModel } from "@/auth/auth.model";

async function request<T extends object = any>(
  path: string,
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  payload?: object,
  headers?: Record<string, string>
) {
  const response = await app.handle(
    new Request(`http://localhost/v1${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        "X-Forwarded-For": "127.0.0.1",
        ...headers,
      },
      body: payload ? JSON.stringify(payload) : undefined,
    })
  );

  if (response.status === 204) {
    return {
      status: response.status,
      data: null,
    };
  }

  let text = await response.text();

  return {
    status: response.status,
    text,
    json: (text ? JSON.parse(text) : null) as unknown as T,
  };
}

export async function tokens() {
  const code = "ABC123";
  const currentSession = session();

  const spy = spyOn(CryptoService, "code").mockReturnValue(
    Promise.resolve(code)
  );
  const email = Bun.randomUUIDv7() + "@gmail.com";

  await POST("/auth/users/request", {
    email,
  });

  const response = await POST<AuthModel.AuthSuccessfulResponse>(
    "/auth/users/confirm",
    {
      email,
      code,
      session: currentSession,
    }
  );

  spy.mockRestore();

  const workspaceResponse = await POST(
    "/workspaces",
    {
      name: Bun.randomUUIDv7(),
      description: Bun.randomUUIDv7(),
    },
    {
      Authorization: `Bearer ${response.json?.tokens?.access}`,
    }
  );

  return {
    ...response.json,
    workspace: workspaceResponse.json?.workspace,
  } as AuthModel.AuthSuccessfulResponse & {
    workspace: Workspace;
  };
}

export function GET<T extends object = any>(
  path: string,
  headers?: Record<string, string>
) {
  return request<T>(path, "GET", undefined, headers);
}

export async function AUTH_GET<T extends object = any>(
  path: string,
  headers?: Record<string, string>
) {
  const response = await tokens();

  return GET<T>(path, {
    ...headers,
    Authorization: `Bearer ${response?.tokens?.access}`,
  });
}

export async function AUTH_POST<T extends object = any>(
  path: string,
  payload?: object,
  headers?: Record<string, string>
) {
  const response = await tokens();

  return request<T>(path, "POST", payload, {
    ...headers,
    Authorization: `Bearer ${response?.tokens?.access}`,
  });
}

export async function AUTH_PATCH<T extends object = any>(
  path: string | ((_payload: Awaited<ReturnType<typeof tokens>>) => string),
  payload?: object,
  headers?: Record<string, string>
) {
  const response = await tokens();

  return request<T>(
    typeof path === "string" ? path : path(response),
    "PATCH",
    payload,
    {
      ...headers,
      Authorization: `Bearer ${response?.tokens?.access}`,
    }
  );
}

export function PATCH<T extends object = any>(
  path: string,
  payload?: object,
  headers?: Record<string, string>
) {
  return request<T>(path, "PATCH", payload, headers);
}

export function POST<T extends object = any>(
  path: string,
  payload?: object,
  headers?: Record<string, string>
) {
  return request<T>(path, "POST", payload, headers);
}

export function PUT(path: string, payload?: object) {
  return request(path, "PUT", payload);
}

export function DELETE(path: string, payload?: object) {
  return request(path, "DELETE", payload);
}

export async function AUTH_DELETE<T extends object = any>(
  path: string,
  payload?: object,
  headers?: Record<string, string>
) {
  const response = await tokens();

  return request<T>(path, "DELETE", payload, {
    ...headers,
    Authorization: `Bearer ${response?.tokens?.access}`,
  });
}

// User-specific authentication helpers
export async function createUserAndWorkspace() {
  const code = "ABC123";
  const currentSession = session();
  const email = Bun.randomUUIDv7() + "@gmail.com";

  const spy = spyOn(CryptoService, "code").mockReturnValue(
    Promise.resolve(code)
  );

  // Request auth code
  await POST("/auth/users/request", { email });

  // Confirm and get tokens
  const authResponse = await POST<AuthModel.AuthSuccessfulResponse>(
    "/auth/users/confirm",
    {
      email,
      code,
      session: currentSession,
    }
  );

  // Create workspace
  const workspaceResponse = await POST(
    "/workspaces",
    {
      name: Bun.randomUUIDv7(),
      description: Bun.randomUUIDv7(),
    },
    {
      Authorization: `Bearer ${authResponse.json?.tokens?.access}`,
    }
  );

  spy.mockRestore();

  return {
    user: {
      id: authResponse.json?.user?.id,
      email: email,
    },
    tokens: authResponse.json?.tokens,
    workspace: workspaceResponse.json?.workspace,
  };
}

export async function authenticateUser(email: string) {
  const code = "ABC123";
  const currentSession = session();

  const spy = spyOn(CryptoService, "code").mockReturnValue(
    Promise.resolve(code)
  );

  await POST("/auth/users/request", { email });

  const authResponse = await POST<AuthModel.AuthSuccessfulResponse>(
    "/auth/users/confirm",
    {
      email,
      code,
      session: currentSession,
    }
  );

  spy.mockRestore();

  return authResponse.json?.tokens;
}

export async function USER_AUTH_GET<T extends object = any>(
  email: string,
  path: string,
  headers?: Record<string, string>
) {
  const tokens = await authenticateUser(email);

  return request<T>(path, "GET", undefined, {
    ...headers,
    Authorization: `Bearer ${tokens?.access}`,
  });
}

export async function USER_AUTH_POST<T extends object = any>(
  email: string,
  path: string,
  payload?: object,
  headers?: Record<string, string>
) {
  const tokens = await authenticateUser(email);

  return request<T>(path, "POST", payload, {
    ...headers,
    Authorization: `Bearer ${tokens?.access}`,
  });
}

export async function USER_AUTH_PATCH<T extends object = any>(
  email: string,
  path: string,
  payload?: object,
  headers?: Record<string, string>
) {
  const tokens = await authenticateUser(email);

  return request<T>(path, "PATCH", payload, {
    ...headers,
    Authorization: `Bearer ${tokens?.access}`,
  });
}

export async function USER_AUTH_DELETE<T extends object = any>(
  email: string,
  path: string,
  payload?: object,
  headers?: Record<string, string>
) {
  const tokens = await authenticateUser(email);

  return request<T>(path, "DELETE", payload, {
    ...headers,
    Authorization: `Bearer ${tokens?.access}`,
  });
}

export function session() {
  return {
    platform: Platform.MOBILE,
    fingerprint: Bun.randomUUIDv7(),
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/72.0.3626.119 Safari/537.36",
  };
}
