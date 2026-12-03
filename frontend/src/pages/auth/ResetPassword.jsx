
import { useRef, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthLayout from "../../components/layout/AuthLayout";
import Button from "../../components/ui/Button";
import Field, { PasswordInput } from "../../components/ui/Field";
import FormAlert from "../../components/ui/FormAlert";
import { REQUEST_TIMEOUT_MS, getServerError } from "../../lib/AuthValidation";

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const token = searchParams.get("token") || "";
  const validToken = /^[a-f0-9]{64}$/i.test(token);

  const [form, setForm] = useState({
    password: "",
    confirmPassword: "",
  });
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");
  const submitting = useRef(false);

  const validatePassword = (password) => {
    if (!password) return "Enter a new password.";
    if (password.length < 8) return "Password must be at least 8 characters.";
    if (new TextEncoder().encode(password).length > 72) {
      return "Password is too long.";
    }
    return "";
  };

  const errors = {
    password: validatePassword(form.password),
    confirmPassword: !form.confirmPassword
      ? "Confirm your password."
      : form.confirmPassword !== form.password
        ? "Passwords do not match."
        : "",
  };

  const shown = (key) =>
    touched[key] || submitted ? errors[key] : "";

  const update = (key) => (e) => {
    setForm((current) => ({
      ...current,
      [key]: e.target.value,
    }));
    setServerError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (submitting.current) return;

    setSubmitted(true);
    setServerError("");

    const firstInvalid = Object.keys(errors).find((key) => errors[key]);

    if (firstInvalid) {
      e.currentTarget.elements.namedItem(firstInvalid)?.focus();
      return;
    }

    submitting.current = true;
    setLoading(true);

    try {
      await axios.post(
        `${import.meta.env.VITE_API_URL}/api/auth/reset-password`,
        {
          token,
          password: form.password,
        },
        { timeout: REQUEST_TIMEOUT_MS }
      );

      toast.success("Password updated. You can now sign in.");
      navigate("/login", { replace: true });
    } catch (err) {
      setServerError(getServerError(err));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  if (!validToken) {
    return (
      <AuthLayout
        title="Invalid reset link"
        description="This password reset link is missing or invalid."
        footer={
          <>
            Remember your password?{" "}
            <Link
              to="/login"
              className="font-medium text-brand-strong underline-offset-4 hover:underline"
            >
              Sign in
            </Link>
          </>
        }
      >
        <Link
          to="/forgot-password"
          className="block text-center text-sm font-medium text-brand-strong underline-offset-4 hover:underline"
        >
          Request a new reset link
        </Link>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Set a new password"
      description="Choose a new password for your Nahj account."
      footer={
        <>
          Remember your password?{" "}
          <Link
            to="/login"
            className="font-medium text-brand-strong underline-offset-4 hover:underline"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <Field label="New password" error={shown("password")}>
          <PasswordInput
            name="password"
            autoComplete="new-password"
            required
            value={form.password}
            onChange={update("password")}
            onBlur={() => setTouched((current) => ({ ...current, password: true }))}
          />
        </Field>

        <Field label="Confirm new password" error={shown("confirmPassword")}>
          <PasswordInput
            name="confirmPassword"
            autoComplete="new-password"
            required
            value={form.confirmPassword}
            onChange={update("confirmPassword")}
            onBlur={() =>
              setTouched((current) => ({
                ...current,
                confirmPassword: true,
              }))
            }
          />
        </Field>

        <FormAlert message={serverError} />

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          className="w-full"
        >
          {loading ? "Updating password" : "Reset password"}
        </Button>
      </form>
    </AuthLayout>
  );
};

export default ResetPassword;
