import { useRef, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../../components/layout/AuthLayout";
import Button from "../../components/ui/Button";
import Field, { Input, PasswordInput } from "../../components/ui/Field";
import FormAlert from "../../components/ui/FormAlert";
import { REQUEST_TIMEOUT_MS, getServerError, validateEmail } from "../../lib/AuthValidation";

const Login = () => {
  const [form, setForm] = useState({ email: "", password: "" });
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState("");
  const submitting = useRef(false);
  const navigate = useNavigate();
  const location = useLocation();

  const errors = {
    email: validateEmail(form.email),
    password: form.password ? "" : "Enter your password.",
  };

  const shown = (key) => (touched[key] || submitted ? errors[key] : "");

  const update = (key) => (e) => {
    const { value } = e.target;
    setForm((f) => ({ ...f, [key]: value }));
    setServerError("");
  };

  const handleBlur = (key) => () => {
    setTouched((t) => ({ ...t, [key]: true }));
    if (key === "email") setForm((f) => ({ ...f, email: f.email.trim() }));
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
      const res = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/auth/login`,
        { email: form.email.trim(), password: form.password },
        { timeout: REQUEST_TIMEOUT_MS }
      );

      const token = res.data?.token;
      if (typeof token !== "string" || !token) {
        setServerError("The server sent an unexpected response. Try again.");
        return;
      }

      localStorage.setItem("token", token);
      toast.success("Welcome back!");
      navigate(location.state?.from || "/");
    } catch (err) {
      setServerError(getServerError(err));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      description="Sign in to pick up where you left off."
      footer={
        <>
          New to Nahj?{" "}
          <Link to="/register" className="font-medium text-brand-strong underline-offset-4 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-5">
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

        <Field label="Password" error={shown("password")}>
          <PasswordInput
            name="password"
            autoComplete="current-password"
            required
            value={form.password}
            onChange={update("password")}
            onBlur={handleBlur("password")}
          />
        </Field>
                <div className="flex justify-end -mt-3">
          <Link
            to="/forgot-password"
            className="text-sm font-medium text-brand-strong underline-offset-4 hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <div>
          <FormAlert message={serverError} />
          <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
            {loading ? "Signing in" : "Sign in"}
          </Button>
        </div>
      </form>
    </AuthLayout>
  );
};

export default Login;
