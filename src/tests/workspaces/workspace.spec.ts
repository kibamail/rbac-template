import { describe, expect, it, beforeEach } from "bun:test";
import {
  AUTH_POST,
  AUTH_PATCH,
  POST,
  PATCH,
  GET,
  tokens,
} from "@/tests/helpers/request";
import { prisma } from "@/database/client";
import { WorkspaceModel } from "@/workspaces/workspace.model";
import { Workspace } from "@gen/prisma";

describe("@workspaces", () => {
  beforeEach(async () => {
    await prisma.memberRole.deleteMany();
    await prisma.member.deleteMany();
    await prisma.workspaceSettings.deleteMany();
    await prisma.workspace.deleteMany();
  });

  it("should create a workspace successfully with authentication", async () => {
    const workspaceData = {
      name: "Test Workspace",
      description: "A test workspace for testing purposes",
    };

    const response = await AUTH_POST("/workspaces", workspaceData);

    expect(response.status).toBe(200);
    expect(response.json).toBeDefined();

    const workspace = response.json as WorkspaceModel.CreateWorkspaceResponse;
    expect(workspace.workspace.id).toBeDefined();
    expect(workspace.workspace.name).toBe(workspaceData.name);
    expect(workspace.workspace.description).toBe(workspaceData.description);
    expect(workspace.workspace.slug).toBe("test-workspace");
    expect(workspace.workspace.createdAt).toBeDefined();
    expect(workspace.workspace.updatedAt).toBeDefined();

    const dbWorkspace = await prisma.workspace.findUnique({
      where: { id: workspace.workspace.id },
      include: {
        members: {
          include: {
            roles: {
              include: {
                role: true,
              },
            },
          },
        },
      },
    });

    expect(dbWorkspace).toBeDefined();
    expect(dbWorkspace?.name).toBe(workspaceData.name);
    expect(dbWorkspace?.description).toBe(workspaceData.description);
    expect(dbWorkspace?.createdById).toBeDefined();
    expect(dbWorkspace?.members).toHaveLength(1);
    expect(dbWorkspace?.members[0].userId).toBeDefined();

    expect(dbWorkspace?.members[0].roles).toHaveLength(1);
    expect(dbWorkspace?.members[0].roles[0].role.slug).toBe("primary-owner");
    expect(dbWorkspace?.members[0].roles[0].role.name).toBe("Primary Owner");
    expect(dbWorkspace?.members[0].roles[0].assignedById).toBeDefined();
  });

  it("should create a workspace without description", async () => {
    const workspaceData = {
      name: "Minimal Workspace",
    };

    const response = await AUTH_POST("/workspaces", workspaceData);

    expect(response.status).toBe(200);
    const workspace = response.json as WorkspaceModel.CreateWorkspaceResponse;
    expect(workspace.workspace.name).toBe(workspaceData.name);
    expect(workspace.workspace.description).toBeNull();
    expect(workspace.workspace.slug).toBe("minimal-workspace");
  });

  it("should generate unique slugs for workspaces with same name", async () => {
    const workspaceData = {
      name: "Duplicate Name",
    };

    const response1 = await AUTH_POST("/workspaces", workspaceData);

    expect(response1.status).toBe(200);
    const workspace1 = response1.json as WorkspaceModel.CreateWorkspaceResponse;
    expect(workspace1.workspace.slug).toBe("duplicate-name");

    const response2 = await AUTH_POST("/workspaces", workspaceData);

    expect(response2.status).toBe(200);
    const workspace2 = response2.json as WorkspaceModel.CreateWorkspaceResponse;
    expect(workspace2.workspace.slug).toBe("duplicate-name-1");
  });

  it("should handle special characters in workspace name", async () => {
    const workspaceData = {
      name: "Test@Workspace#123 & More!",
    };

    const response = await AUTH_POST("/workspaces", workspaceData);

    expect(response.status).toBe(200);
    const workspace = response.json as WorkspaceModel.CreateWorkspaceResponse;
    expect(workspace.workspace.slug).toBe("testworkspace123-and-more");
  });

  it("should automatically assign Primary Owner role to workspace creator", async () => {
    const workspaceData = {
      name: "Role Test Workspace",
    };

    const response = await AUTH_POST("/workspaces", workspaceData);
    expect(response.status).toBe(200);

    const workspace = response.json as WorkspaceModel.CreateWorkspaceResponse;

    // Verify the Primary Owner role was assigned
    const dbWorkspace = await prisma.workspace.findUnique({
      where: { id: workspace.workspace.id },
      include: {
        members: {
          include: {
            roles: {
              include: {
                role: {
                  include: {
                    permissions: {
                      include: {
                        permission: true,
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    expect(dbWorkspace?.members).toHaveLength(1);
    const member = dbWorkspace?.members[0];

    expect(member?.roles).toHaveLength(1);
    const memberRole = member?.roles[0];

    expect(memberRole?.role.slug).toBe("primary-owner");
    expect(memberRole?.role.name).toBe("Primary Owner");
    expect(memberRole?.role.description).toContain("ultimate control");
    expect(memberRole?.assignedById).toBe(member?.userId);

    expect(memberRole?.role.permissions.length).toBeGreaterThan(0);
  });

  it("should create default workspace settings when creating a workspace", async () => {
    const workspaceData = {
      name: "Settings Test Workspace",
      description: "Testing workspace settings creation",
    };

    const response = await AUTH_POST("/workspaces", workspaceData);
    expect(response.status).toBe(200);

    const workspace = response.json as WorkspaceModel.CreateWorkspaceResponse;

    const dbWorkspace = await prisma.workspace.findUnique({
      where: { id: workspace.workspace.id },
      include: {
        settings: true,
      },
    });

    expect(dbWorkspace?.settings).toBeDefined();
    const settings = dbWorkspace?.settings;

    expect(settings?.requireTwoFactor).toBe(false);
    expect(settings?.sessionTimeout).toBe(43200); // 12 hours

    expect(Array.isArray(settings?.allowedEmailDomains)).toBe(true);
    expect(settings?.allowedEmailDomains).toHaveLength(0);

    expect(settings?.createdAt).toBeDefined();
    expect(settings?.updatedAt).toBeDefined();
  });

  it("should create workspace with custom settings when provided", async () => {
    const workspaceData = {
      name: "Custom Settings Workspace",
      description: "Testing custom settings",
      settings: {
        allowedEmailDomains: ["example.com", "test.org"],
        requireTwoFactor: true,
        sessionTimeout: 7200,
      },
    };

    const response = await AUTH_POST("/workspaces", workspaceData);
    expect(response.status).toBe(200);

    const workspace = response.json as WorkspaceModel.CreateWorkspaceResponse;

    const dbWorkspace = await prisma.workspace.findUnique({
      where: { id: workspace.workspace.id },
      include: {
        settings: true,
      },
    });

    expect(dbWorkspace?.settings).toBeDefined();
    const settings = dbWorkspace?.settings;

    expect(settings?.allowedEmailDomains).toEqual(["example.com", "test.org"]);
    expect(settings?.requireTwoFactor).toBe(true);
    expect(settings?.sessionTimeout).toBe(7200);
  });

  it("should require authentication", async () => {
    const workspaceData = {
      name: "Test Workspace",
    };

    const response = await POST("/workspaces", workspaceData);

    expect(response.status).toBe(401);
  });

  it("should validate required fields", async () => {
    const response1 = await AUTH_POST("/workspaces", { name: "" });
    expect(response1.status).toBe(422);

    const response2 = await AUTH_POST("/workspaces", {});
    expect(response2.status).toBe(422);
  });

  it("should validate field lengths", async () => {
    const longName = "a".repeat(101);
    const response1 = await AUTH_POST("/workspaces", { name: longName });
    expect(response1.status).toBe(422);

    const longDescription = "a".repeat(501);
    const response2 = await AUTH_POST("/workspaces", {
      name: "Valid Name",
      description: longDescription,
    });
    expect(response2.status).toBe(422);
  });

  describe("workspace updates", () => {
    it("should update workspace name successfully", async () => {
      const updateData = {
        name: "Updated Workspace Name",
      };

      let originalWorkspace: Workspace | undefined;

      const response = await AUTH_PATCH<WorkspaceModel.UpdateWorkspaceResponse>(
        ({ workspace }) => {
          originalWorkspace = workspace;
          return `/workspaces/${workspace.id}`;
        },
        updateData
      );

      expect(response.status).toBe(200);

      const workspace = response.json;

      expect(workspace?.workspace.name).toBe(updateData.name);
      expect(workspace?.workspace.slug).toBe(originalWorkspace?.slug);
    });

    it("should update workspace slug successfully", async () => {
      const updateData = {
        slug: "custom-slug",
      };

      let originalWorkspace: Workspace | undefined;

      const response = await AUTH_PATCH<WorkspaceModel.UpdateWorkspaceResponse>(
        ({ workspace }) => {
          originalWorkspace = workspace;
          return `/workspaces/${workspace.id}`;
        },
        updateData
      );

      expect(response.status).toBe(200);

      const workspace = response.json;

      expect(workspace?.workspace.slug).toBe("custom-slug");
      expect(workspace?.workspace.name).toBe(originalWorkspace?.name);
    });

    it("should return validation error for duplicate slug", async () => {
      const conflictWorkspace =
        await AUTH_POST<WorkspaceModel.CreateWorkspaceResponse>("/workspaces", {
          name: "Conflict Workspace",
        });

      const updateData = {
        slug: "conflict-workspace",
      };

      const response = await AUTH_PATCH(
        ({ workspace }) => `/workspaces/${workspace.id}`,
        updateData
      );

      expect(response.status).toBe(422);
      expect(response.json?.properties?.message?.const).toBe(
        "Oops! That workspace URL is already taken. How about trying something more unique? 🚀"
      );
    });

    it("should update workspace description successfully", async () => {
      const updateData = {
        description: "Updated description",
      };

      let originalWorkspace: Workspace | undefined;

      const response = await AUTH_PATCH<WorkspaceModel.UpdateWorkspaceResponse>(
        ({ workspace }) => {
          originalWorkspace = workspace;
          return `/workspaces/${workspace.id}`;
        },
        updateData
      );

      expect(response.status).toBe(200);

      const workspace = response.json;

      expect(workspace?.workspace.name).toBe(originalWorkspace?.name);
      expect(workspace?.workspace.description).toBe(updateData.description);
    });

    it("should set description to null", async () => {
      const updateData = {
        description: null,
      };

      const response = await AUTH_PATCH<WorkspaceModel.UpdateWorkspaceResponse>(
        ({ workspace }) => `/workspaces/${workspace.id}`,
        updateData
      );

      expect(response.status).toBe(200);

      const workspace = response.json;

      expect(workspace?.workspace.description).toBeNull();
    });

    it("should update workspace settings successfully", async () => {
      const updateData = {
        settings: {
          requireTwoFactor: true,
          sessionTimeout: 7200,
        },
      };

      let originalWorkspace: Workspace | undefined;

      const response = await AUTH_PATCH<WorkspaceModel.UpdateWorkspaceResponse>(
        ({ workspace }) => {
          originalWorkspace = workspace;
          return `/workspaces/${workspace.id}`;
        },
        updateData
      );

      expect(response.status).toBe(200);

      const dbWorkspace = await prisma.workspace.findUnique({
        where: { id: originalWorkspace?.id },
        include: { settings: true },
      });

      expect(dbWorkspace?.settings?.requireTwoFactor).toBe(true);
      expect(dbWorkspace?.settings?.sessionTimeout).toBe(7200);
    });

    it("should update multiple fields at once", async () => {
      const updateData = {
        name: "Multi Update Workspace",
        description: "Multi update description",
        settings: {
          requireTwoFactor: true,
        },
      };

      let originalWorkspace: Workspace | undefined;

      const response = await AUTH_PATCH<WorkspaceModel.UpdateWorkspaceResponse>(
        ({ workspace }) => {
          originalWorkspace = workspace;
          return `/workspaces/${workspace.id}`;
        },
        updateData
      );

      expect(response.status).toBe(200);

      const workspace = response.json;

      expect(workspace?.workspace.name).toBe(updateData.name);
      expect(workspace?.workspace.description).toBe(updateData.description);
      expect(workspace?.workspace.slug).toBe(originalWorkspace?.slug);

      const dbWorkspace = await prisma.workspace.findUnique({
        where: { id: originalWorkspace?.id },
        include: { settings: true },
      });

      expect(dbWorkspace?.settings?.requireTwoFactor).toBe(true);
    });

    it("should handle empty update gracefully", async () => {
      let originalWorkspace: Workspace | undefined;

      const response = await AUTH_PATCH<WorkspaceModel.UpdateWorkspaceResponse>(
        ({ workspace }) => {
          originalWorkspace = workspace;
          return `/workspaces/${workspace.id}`;
        },
        {}
      );

      expect(response.status).toBe(200);

      const workspace = response.json;

      expect(workspace?.workspace.name).toBe(originalWorkspace?.name);
      expect(workspace?.workspace.description).toBe(
        originalWorkspace?.description
      );
    });

    it("should require authentication", async () => {
      const updateData = {
        name: "Unauthorized Update",
      };

      const response = await PATCH("/workspaces/some-id", updateData);

      expect(response.status).toBe(401);
    });

    it("should validate field lengths", async () => {
      const longName = "a".repeat(101);
      const response1 = await AUTH_PATCH(
        ({ workspace }) => `/workspaces/${workspace.id}`,
        {
          name: longName,
        }
      );
      expect(response1.status).toBe(422);

      const longDescription = "a".repeat(501);
      const response2 = await AUTH_PATCH(
        ({ workspace }) => `/workspaces/${workspace.id}`,
        {
          description: longDescription,
        }
      );
      expect(response2.status).toBe(422);
    });

    it("should return 404 for non-existent workspace", async () => {
      const updateData = {
        name: "Non-existent Update",
      };

      const response = await AUTH_PATCH(
        () => "/workspaces/non-existent-id",
        updateData
      );
      expect(response.status).toBe(404);
    });
  });
});
