import { Layout } from "../components/layout";
import { ArrowButton } from "../components/arrow-button";

export function Login({ failed = false }: { failed?: boolean }) {
    return (
        <Layout>
            <form class="url-bar" action="/login" method="post">
                <input
                    type="password"
                    name="password"
                    placeholder="Secret"
                    aria-label="Secret"
                    autocomplete="current-password"
                    required
                    autofocus
                />
                <ArrowButton label="Log in" />
            </form>
            {failed && <p class="login-error">Wrong secret.</p>}
        </Layout>
    );
}
