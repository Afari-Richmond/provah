export type ProjectStatus = "draft" | "pending_review" | "published" | "rejected";

export type ProjectField =
  | "Engineering & Technology"
  | "Artificial Intelligence"
  | "Cybersecurity"
  | "Health & Medicine"
  | "Finance & Accounting"
  | "Business & Management"
  | "Agriculture & Environment"
  | "Climate Science"
  | "Energy & Sustainability"
  | "Education"
  | "Creative & Media"
  | "Social Sciences & Humanities";

export type TeamMember = {
  id: string;
  name: string;
};

export type ProjectDocument = {
  id: string;
  label: string;
  kind: "pdf" | "video" | "image";
  url: string;
};

export type Project = {
  id: string;
  title: string;
  field: ProjectField;
  status: ProjectStatus;
  problem: string;
  solution: string;
  longDescription?: string;
  techStack: string[];
  tags: string[];
  team: TeamMember[];
  githubUrl?: string;
  demoUrl?: string;
  thesisUrl?: string;
  thesisFileUrl?: string;
  documents: ProjectDocument[];
  imageUrl?: string;
  views: number;
  bookmarks: number;
  messages: number;
  createdAt: string;
  university: string;
  studentId: string;
  studentName: string;
  studentAvatar?: string;
  rejectionReason?: string;
};

export type Role = "student" | "professional" | "admin";

export type Profile = {
  id: string;
  role: Role;
  name: string;
  avatarUrl?: string | null;
  bio: string;
  verified: boolean;
  badges: string[];
  university?: string | null;
  fieldOfStudy?: string | null;
  title?: string | null;
  company?: string | null;
  location?: string | null;
  areasOfInterest: string[];
  coverImageUrl?: string | null;
  skills: string[];
  linkedinUrl?: string | null;
  portfolioUrl?: string | null;
  notificationPreferences: NotificationPreferences;
  lastSeenAt?: string | null;
  availabilityStatus?: AvailabilityStatus | null;
  createdAt: string;
};

export type AvailabilityStatus = "open" | "busy" | "unavailable";

export type NotificationPreferences = {
  messages: boolean;
  connections: boolean;
  projectUpdates: boolean;
};

export type ConnectionStatus = "none" | "pending_sent" | "pending_received" | "accepted" | "declined";

export type Conversation = {
  id: string;
  projectId?: string;
  projectTitle: string;
  counterpartId: string;
  counterpartName: string;
  counterpartRole: "student" | "professional" | "admin";
  counterpartAvatar?: string;
  counterpartLastSeenAt?: string | null;
  counterpartLastReadAt?: string | null;
  lastMessage: string;
  lastMessageAt: string;
  unread: boolean;
};

// How long after sending a message can still be edited — same 15-minute
// window WhatsApp uses. Shared by the client (to show/hide the edit action)
// and the server action (which is the one that actually enforces it).
export const MESSAGE_EDIT_WINDOW_MS = 15 * 60 * 1000;

export type MessageReaction = {
  emoji: string;
  count: number;
  reactedByMe: boolean;
};

export type Message = {
  id: string;
  conversationId: string;
  senderId: "me" | "them";
  body: string;
  createdAt: string;
  status?: "sending" | "sent" | "failed";
  attachmentUrl?: string | null;
  attachmentType?: "image" | "file" | "sticker" | null;
  attachmentName?: string | null;
  editedAt?: string | null;
  replyToId?: string | null;
  replyPreview?: { body: string; senderId: "me" | "them" } | null;
  reactions?: MessageReaction[];
};

export type NotificationType =
  | "project_approved"
  | "project_rejected"
  | "project_submitted"
  | "new_message"
  | "new_interest"
  | "connection_request"
  | "connection_accepted";

export type Notification = {
  id: string;
  type: NotificationType;
  title: string;
  description: string;
  createdAt: string;
  read: boolean;
  link: string | null;
};

export type PostComment = {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string | null;
  body: string;
  imageUrl?: string | null;
  createdAt: string;
};

export type ProjectComment = {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string | null;
  body: string;
  createdAt: string;
};

export type Post = {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar?: string | null;
  authorRole: Role;
  body: string;
  imageUrl?: string | null;
  project?: { id: string; title: string; field: ProjectField } | null;
  createdAt: string;
  likeCount: number;
  likedByMe: boolean;
  comments: PostComment[];
};
