import { verifyFirebaseToken } from "../middleware/auth";

jest.mock("firebase-admin/auth", () => ({
  getAuth: jest.fn(),
}));

jest.mock("../config/firebase", () => ({ db: {} }));

const { getAuth } = require("firebase-admin/auth");

describe("verifyFirebaseToken anonymous rejection", () => {
  it("rejects anonymous guest tokens with 401", async () => {
    getAuth.mockReturnValue({
      verifyIdToken: jest.fn().mockResolvedValue({
        uid: "guest-1",
        firebase: { sign_in_provider: "anonymous" },
      }),
    });
    const req: any = { headers: { authorization: "Bearer guest-token" } };
    let statusCode = 0;
    let payload: any = null;
    const res: any = {
      status: (code: number) => {
        statusCode = code;
        return { json: (body: any) => { payload = body; } };
      },
    };
    const next = jest.fn();
    await verifyFirebaseToken(req, res, next);
    expect(statusCode).toBe(401);
    expect(payload.code).toBe("ANONYMOUS_SIGN_IN_DISABLED");
    expect(next).not.toHaveBeenCalled();
    expect(req.user).toBeUndefined();
  });

  it("allows real account tokens", async () => {
    getAuth.mockReturnValue({
      verifyIdToken: jest.fn().mockResolvedValue({
        uid: "user-1",
        role: "user",
        firebase: { sign_in_provider: "password" },
      }),
    });
    const req: any = { headers: { authorization: "Bearer real-token" } };
    const res: any = { status: jest.fn() };
    const next = jest.fn();
    await verifyFirebaseToken(req, res, next);
    expect(next).toHaveBeenCalled();
    expect(req.user.uid).toBe("user-1");
  });
});
