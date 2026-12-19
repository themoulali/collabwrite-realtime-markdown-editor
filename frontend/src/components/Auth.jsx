
import { useState } from "react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";

function Auth({ onAuthenticated }) {
    const [isLogin, setIsLogin] = useState(true);
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");
        setLoading(true);

        try {
            const endpoint = isLogin ? "login" : "register";

            const response = await fetch(
                `${API_URL}/api/auth/${endpoint}`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                    },
                    body: JSON.stringify(
                        isLogin
                            ? { email, password }
                            : { name, email, password }
                    ),
                }
            );

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || "Authentication failed");
            }

            onAuthenticated(data.token, data.user);
        } catch (err) {
            setError(err.message || "Unable to connect to the server");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="auth-container">
            <form className="auth-card" onSubmit={handleSubmit}>
                <h1>CollabWrite</h1>
                <p className="auth-subtitle">
                    Real-Time Collaborative Markdown Editor
                </p>

                <h2>{isLogin ? "Welcome Back" : "Create Account"}</h2>

                {!isLogin && (
                    <label>
                        Full Name
                        <input
                            type="text"
                            value={name}
                            onChange={(event) => setName(event.target.value)}
                            placeholder="Enter your name"
                            minLength={2}
                            maxLength={50}
                            required
                        />
                    </label>
                )}

                <label>
                    Email Address
                    <input
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        placeholder="Enter your email"
                        required
                    />
                </label>

                <label>
                    Password
                    <input
                        type="password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        placeholder="Enter your password"
                        minLength={8}
                        required
                    />
                </label>

                {error && (
                    <p className="auth-error" role="alert">
                        {error}
                    </p>
                )}

                <button type="submit" disabled={loading}>
                    {loading
                        ? "Please wait..."
                        : isLogin
                            ? "Login"
                            : "Register"}
                </button>

                <p className="auth-switch">
                    {isLogin
                        ? "Don't have an account?"
                        : "Already have an account?"}

                    <button
                        type="button"
                        className="auth-switch-button"
                        onClick={() => {
                            setIsLogin(!isLogin);
                            setError("");
                        }}
                    >
                        {isLogin ? "Register" : "Login"}
                    </button>
                </p>
            </form>
        </div>
    );
}

export default Auth;