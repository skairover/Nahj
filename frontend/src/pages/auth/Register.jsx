import { useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { Link, useNavigate } from "react-router-dom";
import AuthLayout from "../../components/layout/AuthLayout";
import Button from "../../components/ui/Button";
import Field, { Input } from "../../components/ui/Field";

const Register = () => {
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmError, setConfirmError] = useState("");
  const navigate = useNavigate();

  const update = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    setConfirmError("");

    if (form.password !== form.confirmPassword) {
      setConfirmError("Passwords do not match");
      setLoading(false);
      return;
    }

    try {
      const res = await axios.post(`${import.meta.env.VITE_API_URL}/api/auth/register`, {
        name: form.name,
        email: form.email,
        password: form.password,
      });

      localStorage.setItem("token", res.data.token);
      toast.success(res.data.message);

      setTimeout(() => {
        navigate("/");
      }, 1500);
    } catch (err) {
      const message = err.response?.data?.error || "Something went wrong";
      setError(message);
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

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
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <Field label="Full name">
          <Input
            type="text"
            autoComplete="name"
            required
            minLength={3}
            maxLength={30}
            value={form.name}
            onChange={update("name")}
          />
        </Field>

        <Field label="Email">
          <Input
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={form.email}
            placeholder="you@university.dz"
            onChange={update("email")}
          />
        </Field>

        <Field label="Password">
          <Input
            type="password"
            autoComplete="new-password"
            required
            value={form.password}
            onChange={update("password")}
          />
        </Field>

        <Field label="Confirm password" error={confirmError}>
          <Input
            type="password"
            autoComplete="new-password"
            required
            value={form.confirmPassword}
            onChange={update("confirmPassword")}
          />
        </Field>

        {error && (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        )}

        <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">
          {loading ? "Creating account" : "Create account"}
        </Button>
      </form>
    </AuthLayout>
  );
};

export default Register;
