import { useEffect, useRef, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "../../components/layout/AuthLayout";
import Button from "../../components/ui/Button";
import Field, { Input, PasswordInput } from "../../components/ui/Field";
import FormAlert from "../../components/ui/FormAlert";
import {
  PASSWORD_MAX_BYTES,
  PASSWORD_MIN,
  REQUEST_TIMEOUT_MS,
  getServerError,
  validateConfirmPassword,
  validateEmail,
  validateName,
  validateNewPassword,
} from "../../lib/AuthValidation";

const REDIRECT_DELAY_MS = 1500;

const Register = () => {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [serverError, setServerError] = useState("");
  const submitting = useRef(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!registered) return undefined;
    const timer = setTimeout(() => navigate("/"), REDIRECT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [registered, navigate]);

  const errors = {
    name: validateName(form.name),
    email: validateEmail(form.email),
    password: validateNewPassword(form.password),
    confirmPassword: validateConfirmPassword(form.password, form.confirmPassword),
  };

  const shown = (key) => (touched[key] || submitted ? errors[key] : "");

  const passwordSuccess = form.password && !errors.password ? "Password length is good." : "";
  const confirmSuccess = form.confirmPassword && !errors.confirmPassword ? "Passwords match." : "";

  const update = (key) => (e) => {
    const { value } = e.target;
    setForm((f) => ({ ...f, [key]: value }));
    setServerError("");
  };

  const handleBlur = (key) => () => {
    setTouched((t) => ({ ...t, [key]: true }));
    if (key === "name" || key === "email") {
      setForm((f) => ({ ...f, [key]: f[key].trim() }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting.current || registered) return;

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
      const res = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/auth/register`,
        {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
        },
        { timeout: REQUEST_TIMEOUT_MS }
      );

      const token = res.data?.token;
      if (typeof token !== "string" || !token) {
        setServerError("The server sent an unexpected response. Try again.");
        return;
      }

      localStorage.setItem("token", token);
      toast.success(res.data?.message || "Account created. Welcome to Nahj!");
      setRegistered(true);
    } catch (err) {
      setServerError(getServerError(err));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  const busy = loading || registered;

  return (
    <AuthLayout
      title="Create your account"
      description="Join your classmates on Nahj."
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="font-medium text-brand-strong underline-offset-4 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
        <Field label="Full name" error={shown("name")}>
          <Input
            name="name"
            type="text"
            autoComplete="name"
            autoCapitalize="words"
            required
            value={form.name}
            onChange={update("name")}
            onBlur={handleBlur("name")}
          />
        </Field>

        <Field label="Email" error={shown("email")}>
          <Input
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            value={form.email}
            placeholder="you@university.dz"
            onChange={update("email")}
            onBlur={handleBlur("email")}
          />
        </Field>

        <Field
          label="Password"
          hint={`Use ${PASSWORD_MIN} to ${PASSWORD_MAX_BYTES} characters.`}
          error={shown("password")}
          success={passwordSuccess}
        >
          <PasswordInput
            name="password"
            autoComplete="new-password"
            required
            value={form.password}
            onChange={update("password")}
            onBlur={handleBlur("password")}
          />
        </Field>

        <Field label="Confirm password" error={shown("confirmPassword")} success={confirmSuccess}>
          <PasswordInput
            name="confirmPassword"
            toggleName="confirm password"
            autoComplete="new-password"
            required
            value={form.confirmPassword}
            onChange={update("confirmPassword")}
            onBlur={handleBlur("confirmPassword")}
          />
        </Field>

        <div>
          <FormAlert message={serverError} />
          <Button type="submit" variant="primary" size="lg" loading={busy} className="w-full">
            {registered ? "Redirecting" : loading ? "Creating account" : "Create account"}
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
};

export default Register;
