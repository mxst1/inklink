import { router, useLocalSearchParams } from "expo-router";
import {
  View,
  Text,
  Pressable,
  Share,
  StyleSheet,
  StatusBar,
  Platform,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEffect, useState } from "react";
import Canvas from "../src/components/canvas/Canvas";
import { useAuth } from "../src/lib/AuthProvider";
import { shareLink } from "../src/lib/links";
import { PAPER } from "../src/lib/strokes.mjs";
import { useDrawing } from "../src/lib/useDrawing";
import { supabase } from "../src/services/supabase/auth";

const ROSE    = "#E8779A";
const BG      = "#0F0C12";
const SURFACE = "#1A1620";
const BORDER  = "#2A2232";
const TEXT    = "#F0EAF5";

const COLORS = ["#1A1420", "#E8779A", "#7C6AFB", "#4ECDC4", "#F7B731", "#FFFFFF"];
const SIZES  = [4, 10, 22]; // on the 1200 x 1200 canvas
const STATUS = { loading: "Loading…", saving: "Saving…", saved: "Saved", offline: "Not connected. Retrying…" };

export default function CanvasScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams();
  const { user, loading } = useAuth();
  const isWeb  = Platform.OS === "web";

  const {
    drawing, strokes, live, people, status, error, canUndo,
    newId, drawLive, finish, undo, remove,
  } = useDrawing(id, user);

  const [size, setSize]             = useState(0);
  const [color, setColor]           = useState(COLORS[0]);
  const [sizeIdx, setSizeIdx]       = useState(1);
  const [isEraser, setIsEraser]     = useState(false);
  const [showColors, setShowColors] = useState(false);
  const [copied, setCopied]         = useState(false);

  const isOwner     = !!drawing && user?.id === drawing.owner_id;
  const strokeWidth = SIZES[sizeIdx];

  useEffect(() => {
    if (!loading && !user) {
      router.replace({ pathname: "/auth", params: { mode: "login", next: `/canvas?id=${id}` } });
    }
  }, [loading, user, id]);

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/dashboard"));

  const handleShare = async () => {
    const { data: token, error } = await supabase.rpc("create_drawing_invite", { drawing_uuid: id });
    if (error) {
      alert("Couldn't make a link. Check your connection and try again.");
      return;
    }
    const link = shareLink(token);
    if (!isWeb) {
      Share.share({ message: `Draw with me on InkLink: ${link}` });
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt("Copy this link", link);
    }
  };

  const handleDelete = () => {
    const doDelete = async () => {
      try {
        await remove();
        router.replace("/dashboard");
      } catch (e) {
        console.error(e);
        const message = "The canvas wasn't deleted. Check your connection and try again.";
        isWeb ? window.alert(message) : Alert.alert("Couldn't delete", message);
      }
    };
    if (isWeb) {
      if (window.confirm("Delete this drawing? This cannot be undone.")) doDelete();
    } else {
      Alert.alert("Delete drawing", "This cannot be undone.", [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: doDelete },
      ]);
    }
  };

  if (error) {
    return (
      <View style={[styles.root, styles.message]}>
        <Text style={styles.messageText}>{error}</Text>
        <Pressable style={styles.shareBtn} onPress={() => router.replace("/dashboard")}>
          <Text style={styles.shareBtnText}>Go to your canvases</Text>
        </Pressable>
      </View>
    );
  }

  const friends = people.filter((p) => p.id !== user?.id);

  return (
    <View
      style={[styles.root, {
        paddingTop: isWeb ? 16 : insets.top + 8,
        paddingBottom: isWeb ? 12 : insets.bottom + 8,
      }]}
    >
      <StatusBar barStyle="light-content" />

      <View style={styles.toolbar}>
        <Pressable
          accessibilityLabel="Back"
          style={({ pressed }) => [styles.toolBtn, pressed && styles.toolBtnPressed]}
          onPress={leave}
        >
          <Text style={styles.toolIcon}>←</Text>
        </Pressable>

        <Text style={styles.drawingName} numberOfLines={1}>
          {drawing ? drawing.name || "Untitled drawing" : "Loading…"}
        </Text>

        {isOwner && (
          <Pressable
            style={({ pressed }) => [styles.shareBtn, pressed && styles.toolBtnPressed]}
            onPress={handleShare}
          >
            <Text style={styles.shareBtnText}>{copied ? "Copied" : "Share"}</Text>
          </Pressable>
        )}

        {isOwner && (
          <Pressable
            style={({ pressed }) => [styles.deleteBtn, pressed && styles.toolBtnPressed]}
            onPress={handleDelete}
          >
            <Text style={styles.deleteBtnText}>Delete</Text>
          </Pressable>
        )}
      </View>

      <View style={styles.statusRow}>
        <Text style={[styles.statusText, status === "offline" && styles.statusBad]}>
          {STATUS[status]}
        </Text>
        <Text style={styles.statusText} numberOfLines={1}>
          {friends.length ? `Here now: ${friends.map((p) => p.name).join(", ")}` : "Only you are here"}
        </Text>
      </View>

      <View
        style={styles.canvasArea}
        onLayout={({ nativeEvent: { layout } }) =>
          setSize(Math.floor(Math.min(layout.width, layout.height)))
        }
      >
        {size > 0 && (
          <View style={[styles.canvasWrap, { width: size, height: size }]}>
            <Canvas
              size={size}
              strokes={strokes}
              live={live}
              isEraser={isEraser}
              color={isEraser ? PAPER : color}
              width={strokeWidth * (isEraser ? 2.5 : 1)}
              newId={newId}
              onDraw={drawLive}
              onFinish={finish}
            />
          </View>
        )}
      </View>

      <View style={[styles.toolbar, styles.tools]}>
        <Pressable
          accessibilityLabel="Choose a color"
          style={[styles.colorBtn, { backgroundColor: color }]}
          onPress={() => { setShowColors((v) => !v); setIsEraser(false); }}
        />

        <Pressable
          accessibilityLabel="Change brush size"
          style={styles.toolBtn}
          onPress={() => setSizeIdx((i) => (i + 1) % SIZES.length)}
        >
          <View style={[styles.sizeDot, {
            width: 9 + sizeIdx * 5,
            height: 9 + sizeIdx * 5,
            backgroundColor: isEraser ? "#888" : color,
          }]} />
        </Pressable>

        <Pressable
          accessibilityLabel="Eraser"
          accessibilityState={{ selected: isEraser }}
          style={[styles.toolBtn, isEraser && styles.toolBtnActive]}
          onPress={() => setIsEraser((v) => !v)}
        >
          <Text style={[styles.toolIcon, isEraser && styles.toolIconActive]}>◻</Text>
        </Pressable>

        <View style={styles.toolDivider} />

        <Pressable
          accessibilityLabel="Undo your last stroke"
          style={[styles.toolBtn, !canUndo && styles.toolBtnDisabled]}
          onPress={undo}
          disabled={!canUndo}
        >
          <Text style={[styles.toolIcon, !canUndo && styles.toolIconDim]}>↩</Text>
        </Pressable>

        {showColors && (
          <View style={styles.colorPopover}>
            {COLORS.map((c) => (
              <Pressable
                key={c}
                accessibilityLabel={`Color ${c}`}
                style={[
                  styles.colorSwatch,
                  { backgroundColor: c },
                  c === color && styles.colorSwatchActive,
                  c === "#FFFFFF" && styles.colorSwatchWhite,
                ]}
                onPress={() => { setColor(c); setShowColors(false); }}
              />
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: BG, paddingHorizontal: 12 },
  message: { alignItems: "center", justifyContent: "center", gap: 20 },
  messageText: { color: TEXT, fontSize: 17, textAlign: "center", maxWidth: 360 },
  canvasArea: { flex: 1, alignItems: "center", justifyContent: "center" },
  statusRow: { flexDirection: "row", justifyContent: "space-between", gap: 16, paddingHorizontal: 6, paddingVertical: 8 },
  statusText: { color: "#A394AE", fontSize: 13, flexShrink: 1 },
  statusBad: { color: "#FFB86B" },
  canvasWrap: {
    backgroundColor: PAPER,
    borderRadius: 16,
    overflow: "hidden",
  },
  toolbar: {
    zIndex: 10,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: SURFACE,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: BORDER,
    paddingHorizontal: 8,
    paddingVertical: 6,
    gap: 2,
    ...Platform.select({
      web: { boxShadow: "0 4px 24px rgba(0,0,0,0.4)" },
      default: { elevation: 8 },
    }),
  },
  tools: { alignSelf: "center", marginTop: 10 },
  toolBtn:         { width: 44, height: 40, borderRadius: 9, justifyContent: "center", alignItems: "center" },
  toolBtnPressed:  { opacity: 0.5 },
  toolBtnActive:   { backgroundColor: "#E8779A22" },
  toolBtnDisabled: { opacity: 0.25 },
  toolIcon:        { fontSize: 17, color: "#9988AA" },
  toolIconActive:  { color: ROSE },
  toolIconDim:     { color: "#4A3F55" },
  toolDivider:     { width: 1, height: 20, backgroundColor: BORDER, marginHorizontal: 4 },
  drawingName:     { fontSize: 13, fontWeight: "600", color: TEXT, marginLeft: 4, flex: 1 },
  shareBtn:        { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 8, backgroundColor: ROSE, marginRight: 6 },
  shareBtnText:    { fontSize: 13, color: "#1A0A11", fontWeight: "700" },
  deleteBtn:       { paddingHorizontal: 10, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: "#5C2020", backgroundColor: "#2A1010", marginRight: 2 },
  deleteBtnText:   { fontSize: 12, color: "#FF6B6B", fontWeight: "600" },
  colorBtn:        { width: 32, height: 32, borderRadius: 16, marginHorizontal: 6, borderWidth: 2, borderColor: "#3A3045" },
  sizeDot:         { borderRadius: 99, borderWidth: 1.5, borderColor: "#8E7F9C" },
  colorPopover: {
    position: "absolute",
    bottom: 60,
    left: 0,
    zIndex: 20,
    flexDirection: "row",
    gap: 8,
    backgroundColor: SURFACE,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER,
    padding: 10,
    ...Platform.select({
      web: { boxShadow: "0 4px 20px rgba(0,0,0,0.4)" },
      default: { elevation: 8 },
    }),
  },
  colorSwatch:       { width: 32, height: 32, borderRadius: 16, borderWidth: 2, borderColor: "transparent" },
  colorSwatchActive: { borderColor: "#fff", transform: [{ scale: 1.15 }] },
  colorSwatchWhite:  { borderColor: "#3A3045" },
});