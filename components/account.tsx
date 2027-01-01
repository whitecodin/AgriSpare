"use client";
import { useState } from "react";
import { api, sb, fields, Row, upload } from "@/lib/client";
import { Button as B } from "./ui/button";
export function ProfileForm({
  role,
  initial = {},
  fixed = false,
}: {
  role: string;
  initial?: Row;
  fixed?: boolean;
}) {
  const [r, R] = useState(role);
  const field = (
    name: string,
    title: string,
    type = "text",
    required = true,
  ) => (
    <label key={name}>
      {title}
      <input
        name={name}
        type={type}
        required={required}
        defaultValue={initial[name]}
        step={type === "number" ? "any" : undefined}
        pattern={name === "pin" ? "[1-9][0-9]{5}" : undefined}
      />
    </label>
  );
  return (
    <>
      <label>
        Account type
        <select
          disabled={fixed}
          name="role"
          value={r}
          onChange={(e) => R(e.target.value)}
        >
          {["farmer", "dealer", "distributor", "technician"].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      {fixed && <input type="hidden" name="role" value={r} />}
      {field("name", "Full name")}
      <label>
        Language
        <select defaultValue={initial.lang} name="lang">
          <option value="en">English</option>
          <option value="hi">हिन्दी</option>
          <option value="bn">বাংলা</option>
        </select>
      </label>
      <div className="pair">
        {field("village", "Village or locality")}
        {field("district", "District")}
        {field("state", "State")}
        {field("pin", "PIN code")}
      </div>
      {r !== "farmer" && (
        <>
          <small>
            Business contacts are public after approval. Shop coordinates are
            used for directions.
          </small>
          {r === "technician" ? (
            <>
              {field("expertise", "Expertise and experience")}
              {field("radius", "Travel radius (km)", "number")}
              {field("fee", "Visit fee (₹)", "number")}
            </>
          ) : (
            <>
              {field("shop", "Shop name")}
              {field("brands", "Brands")}
              {field("categories", "Categories")}
            </>
          )}
          {field("hours", "Working hours")}
          {field("phone", "Public contact", "tel")}
          <div className="pair">
            {field("lat", "Latitude", "number")}
            {field("lng", "Longitude", "number")}
          </div>
          <label>
            Verification photo (optional)
            <input name="document" accept="image/*" type="file" />
          </label>
        </>
      )}
    </>
  );
}
export function Account({
  role,
  modal,
  setModal,
  task,
  account,
  busy,
  done,
  notify,
}: Row) {
  const [otp, setOtp] = useState(false),
    [sent, setSent] = useState(false),
    [forgot, F] = useState(false);
  const register = modal === "signup",
    onboard = modal === "onboard",
    reset = modal === "reset";
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        const f = e.currentTarget;
        task(async () => {
          const { email, password, phone, token, ...profile } = fields(f);
          const file = new FormData(f).get("document");
          if (!sb) {
            await api(register ? "register" : "login", {
              email,
              password,
              profile,
            });
            if (file instanceof File && file.size)
              await api("profile", {
                ...profile,
                document: await upload(file),
              });
          } else if (onboard) {
            if (file instanceof File && file.size)
              profile.document = await upload(file);
            await api("onboard", profile);
          } else {
            const result = reset
              ? await sb.auth.updateUser({ password })
              : forgot
                ? await sb.auth.resetPasswordForEmail(email, {
                    redirectTo: location.origin,
                  })
                : otp
                  ? sent
                    ? await sb.auth.verifyOtp({ phone, token, type: "sms" })
                    : await sb.auth.signInWithOtp({ phone })
                  : register
                    ? await sb.auth.signUp({
                        email,
                        password,
                        options: { emailRedirectTo: location.origin },
                      })
                    : await sb.auth.signInWithPassword({ email, password });
            if (result.error) throw result.error;
            if (forgot) {
              notify("Check your email for a reset link");
              return;
            }
            if (otp && !sent) {
              setSent(true);
              return;
            }
            if (register && !(await sb.auth.getSession()).data.session) {
              notify("Verify your email before completing your profile");
              return;
            }
          }
          done();
          await account();
        });
      }}
    >
      {!sb && (
        <small>
          Local development • Email and password only. Use a testing password.
        </small>
      )}
      {!onboard &&
        (otp ? (
          <>
            <input name="phone" placeholder="+91 mobile" required />
            {sent && <input name="token" placeholder="SMS code" required />}
          </>
        ) : (
          <>
            {!reset && (
              <input
                name="email"
                type="email"
                required
                placeholder="Email address"
              />
            )}
            {!forgot && (
              <input
                name="password"
                type="password"
                required
                minLength={8}
                placeholder="Password · 8+ characters"
              />
            )}
          </>
        ))}
      {(onboard || (register && !sb)) && <ProfileForm role={role} />}
      <B disabled={busy}>
        {busy
          ? "Please wait…"
          : onboard
            ? "Finish profile"
            : reset
              ? "Set password"
              : forgot
                ? "Email reset link"
                : otp
                  ? sent
                    ? "Verify OTP"
                    : "Text me a code"
                  : register
                    ? "Create account"
                    : "Sign in"}
      </B>
      {!onboard && !reset && (
        <>
          <button
            type="button"
            onClick={() => {
              F(false);
              setOtp(false);
              setModal(register ? "login" : "signup");
            }}
          >
            {register
              ? "Already registered? Sign in"
              : "New here? Create account"}
          </button>
          {sb && (
            <>
              <button
                type="button"
                onClick={() => {
                  F(!forgot);
                  setOtp(false);
                }}
              >
                {forgot ? "Back to password" : "Forgot password?"}
              </button>
              {process.env.NEXT_PUBLIC_SMS_ENABLED === "true" && (
                <button
                  type="button"
                  onClick={() => {
                    setOtp(!otp);
                    F(false);
                  }}
                >
                  Switch to {otp ? "email" : "SMS OTP"}
                </button>
              )}
              {process.env.NEXT_PUBLIC_GOOGLE_ENABLED === "true" && (
                <button
                  type="button"
                  onClick={() =>
                    sb!.auth.signInWithOAuth({
                      provider: "google",
                      options: { redirectTo: location.origin },
                    })
                  }
                >
                  Continue with Google
                </button>
              )}
            </>
          )}
        </>
      )}
    </form>
  );
}
