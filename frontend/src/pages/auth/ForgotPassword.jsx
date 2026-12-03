
import { useRef, useState } from "react";
import axios from "axios";
import { Link } from "react-router-dom";
import AuthLayout from "../../components/layout/AuthLayout";
import Button from "../../components/ui/Button";
import Field, { Input } from "../../components/ui/Field";
import FormAlert from "../../components/ui/FormAlert";
import {
  REQUEST_TIMEOUT_MS,
  getServerError,
  validateEmail,
} from "../../lib/AuthValidation";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [touched, setTouched] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [serverError, setServerError] = useState("");
  const submitting = useRef(false);

  const emailError = validateEmail(email);
  const shownEmailError = touched || submitted ? emailError : "";

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (submitting.current) return;

    setSubmitted(true);
    setServerError("");
    setMessage("");

    if (emailError) return;

    submitting.current = true;
    setLoading(true);

    try {
      const res = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/auth/forgot-password`,
        { email: email.trim() },
        { timeout: REQUEST_TIMEOUT_MS }
      );

      setMessage(res.data?.message || "If an account with that email exists, a password reset link has been sent.");
    } catch (err) {
      setServerError(getServerError(err));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Forgot your password?"
      description="Enter your email address and we'll send you a link to reset your password."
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
        <Field label="Email" error={shownEmailError}>
          <Input
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
            value={email}
            placeholder="you@university.dz"
            onChange={(e) => {
              setEmail(e.target.value);
              setMessage("");
              setServerError("");
            }}
            onBlur={() => {
              setTouched(true);
              setEmail((value) => value.trim());
            }}
          />
        </Field>

        <FormAlert message={serverError} />

        {message && (
          <p role="status" className="text-sm text-brand-strong">
            {message}
          </p>
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={loading}
          className="w-full"
        >
          {loading ? "Sending link" : "Send reset link"}
        </Button>
      </form>
    </AuthLayout>
  );
};

export default ForgotPassword;
