import { useState, useEffect } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, {
	useSharedValue,
	useAnimatedStyle,
	withTiming,
	interpolate,
} from "react-native-reanimated";
import { useLocalSearchParams, router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Field, Logo, Message } from "../src/components/ui";
import { useAuth } from "../src/lib/AuthProvider";
import { safeNext } from "../src/lib/links";
import { supabase } from "../src/services/supabase/auth";
import { BOLD, DESK, DESK_DARK, FAINT, FONT, INK, PAPER } from "../src/theme";

export default function AuthScreen() {
	const { user, loading } = useAuth();
	const { mode, next: nextParam } = useLocalSearchParams();
	const next = safeNext(nextParam);

	// Runs after signing in or up too, since that changes `user`.
	useEffect(() => {
		if (!loading && user) router.replace(next);
	}, [user, loading, next]);

	const insets = useSafeAreaInsets();

	const startLogin = mode == "login";

	const [isLogin, setIsLogin] = useState(startLogin);

	const [name, setName] = useState("");
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [note, setNote] = useState(null);
	const [busy, setBusy] = useState(false);

	const rotation = useSharedValue(startLogin ? 0 : 180);
	const sliderX = useSharedValue(startLogin ? 0 : 1);

	const switchMode = () => {
		const login = !isLogin;

		setIsLogin(login);
		setNote(null);

		sliderX.value = withTiming(login ? 0 : 1, {
			duration: 350,
		});

		rotation.value = withTiming(login ? 0 : 180, {
			duration: 700,
		});

		setTimeout(() => {
			router.replace({
				pathname: "/auth",
				params: {
					mode: login ? "login" : "signup",
					...(nextParam && { next: nextParam }),
				},
			});
		}, 700);
	};

	const sliderStyle = useAnimatedStyle(() => ({
		transform: [
			{
				// Slides by its own width, so it fits any screen.
				translateX: `${sliderX.value * 100}%`,
			},
		],
	}));

	const loginStyle = useAnimatedStyle(() => {
		const opacity = interpolate(rotation.value, [0, 80, 100], [1, 0, 0]);
		const scale = interpolate(rotation.value, [0, 90, 180], [1, 0.95, 1]);

		return {
			opacity,
			transform: [
				{ perspective: 1200 },
				{ rotateY: `${rotation.value}deg` },
				{ scale },
			],
		};
	});

	const signupStyle = useAnimatedStyle(() => {
		const opacity = interpolate(rotation.value, [80, 100, 180], [0, 0, 1]);
		const scale = interpolate(rotation.value, [0, 90, 180], [1, 0.95, 1]);

		return {
			opacity,
			position: "absolute",
			width: "100%",
			transform: [
				{ perspective: 1200 },
				{ rotateY: `${rotation.value + 180}deg` },
				{ scale },
			],
		};
	});

	const signIn = async () => {
		if (busy) return;
		setBusy(true);
		setNote(null);
		const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
		setBusy(false);
		if (error) setNote(error.message);
	};

	const signUp = async () => {
		if (busy) return;
		if (!name.trim()) return setNote("Enter your name.");
		setBusy(true);
		setNote(null);
		const { data, error } = await supabase.auth.signUp({
			email: email.trim(),
			password,
			options: { data: { name: name.trim() } },
		});
		setBusy(false);
		if (error) setNote(error.message);
		// With email confirmation on, Supabase doesn't sign you in yet.
		else if (!data.session) setNote("Account created. Open the link we emailed you, then log in.");
	};

	if (loading) return <Message>Loading…</Message>;

	const joining = next.startsWith("/join/");
	const problem = note && (
		<Text style={styles.note} aria-live="polite">
			{note}
		</Text>
	);
	const emailField = (
		<Field
			label="Email"
			placeholder="you@example.com"
			value={email}
			onChangeText={setEmail}
			autoCapitalize="none"
			autoComplete="email"
			keyboardType="email-address"
		/>
	);

	const loginForm = (
		<View style={styles.form}>
			<Text style={styles.title}>Welcome back</Text>
			<Text style={styles.subtitle}>{joining ? "Sign in to join the drawing." : "Sign in to see your drawings."}</Text>
			{emailField}
			<Field
				label="Password"
				placeholder="Password"
				secureTextEntry
				autoComplete="current-password"
				value={password}
				onChangeText={setPassword}
				onSubmitEditing={signIn}
			/>
			{isLogin && problem}
			<Button title={busy ? "Logging in…" : "Log in"} onPress={signIn} disabled={busy} style={{ marginTop: 6 }} />
		</View>
	);

	const signupForm = (
		<View style={styles.form}>
			<Text style={styles.title}>Create account</Text>
			<Text style={styles.subtitle}>{joining ? "You need an account to join the drawing." : "Start drawing with friends and save your work."}</Text>
			<Field label="Name" placeholder="Your name" value={name} onChangeText={setName} maxLength={24} autoComplete="name" />
			{emailField}
			<Field
				label="Password"
				placeholder="At least 6 characters"
				secureTextEntry
				autoComplete="new-password"
				value={password}
				onChangeText={setPassword}
				onSubmitEditing={signUp}
			/>
			{!isLogin && problem}
			<Button title={busy ? "Creating account…" : "Create account"} onPress={signUp} disabled={busy} style={{ marginTop: 6 }} />
		</View>
	);

	return (
		<KeyboardAvoidingView style={{ flex: 1, backgroundColor: DESK }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
			<ScrollView
				keyboardShouldPersistTaps="handled"
				contentContainerStyle={[styles.page, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}
			>
				<View style={styles.column}>
					<View style={{ alignSelf: "flex-start" }}>
						<Logo onPress={() => router.replace("/")} />
					</View>

					<View style={styles.toggle}>
						<Animated.View style={[styles.slider, sliderStyle]} />
						<Pressable accessibilityRole="button" style={styles.tab} onPress={() => isLogin || switchMode()}>
							<Text style={styles.tabText}>Login</Text>
						</Pressable>
						<Pressable accessibilityRole="button" style={styles.tab} onPress={() => !isLogin || switchMode()}>
							<Text style={styles.tabText}>Sign up</Text>
						</Pressable>
					</View>

					<View style={styles.cards}>
						<Animated.View
							aria-hidden={!isLogin}
							style={[styles.card, loginStyle, { pointerEvents: isLogin ? "auto" : "none" }]}
						>
							{loginForm}
						</Animated.View>
						<Animated.View
							aria-hidden={isLogin}
							style={[styles.card, signupStyle, { pointerEvents: isLogin ? "none" : "auto" }]}
						>
							{signupForm}
						</Animated.View>
					</View>
				</View>
			</ScrollView>
		</KeyboardAvoidingView>
	);
}

const styles = StyleSheet.create({
	page: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
	column: { width: "100%", maxWidth: 440, gap: 22 },
	toggle: { flexDirection: "row", backgroundColor: DESK_DARK, borderRadius: 26, padding: 4 },
	slider: { position: "absolute", top: 4, bottom: 4, left: 4, right: "50%", backgroundColor: PAPER, borderRadius: 22 },
	tab: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center" },
	tabText: { fontFamily: BOLD, fontSize: 16, color: INK },
	cards: { minHeight: 560 },
	card: { width: "100%", backgroundColor: PAPER, borderRadius: 6, padding: 28 },
	form: { gap: 18 },
	title: { fontFamily: BOLD, fontSize: 34, lineHeight: 42, color: INK },
	subtitle: { fontFamily: FONT, fontSize: 16, lineHeight: 23, color: FAINT, marginTop: -12 },
	note: { fontFamily: BOLD, fontSize: 15, lineHeight: 22, color: "#B3123F" },
});
