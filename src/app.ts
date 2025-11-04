import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';
import path from 'path';
import fs from 'fs';

import cookieParser from 'cookie-parser';
import authRoutes from './routes/auth';
import postsRoutes from './routes/posts';
import likesRoutes from './routes/likes';
import commentsRoutes from './routes/comments';
import notificationsRoutes from './routes/notifications';
import pushRoutes from './routes/push';
import usersRoutes from './routes/users';
import followsRoutes from './routes/follows';
import messagesRoutes from './routes/messages';
import storiesRoutes from './routes/stories';

// Load Swagger/OpenAPI file in a way that works both in dev (src/) and after build (dist/)
const possibleDistPath = path.join(__dirname, 'docs', 'openapi.yaml');
const possibleSrcPath = path.join(process.cwd(), 'src', 'docs', 'openapi.yaml');
const swaggerPath = fs.existsSync(possibleDistPath) ? possibleDistPath : possibleSrcPath;
const swaggerDocument = YAML.load(swaggerPath);

const app = express();

// Build whitelist from FRONTEND_URL or FRONTEND_URLS env var (comma separated)
const rawFrontend = process.env.FRONTEND_URLS || process.env.FRONTEND_URL || 'http://localhost:3000';
const allowedOrigins = rawFrontend.split(',').map(s => s.trim()).filter(Boolean);
console.log('Allowed CORS origins:', allowedOrigins);

// Build a reusable CORS options object so preflight uses the same configuration
const corsOptions = {
	origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean | string) => void) => {
		// if no origin (eg. server-to-server, curl), allow
		if (!origin) return callback(null, true);
		// Normalize and compare hosts so entries like 'tr0hm.vercel.app' or 'https://tr0hm.vercel.app'
		// both match. This is more tolerant for env var formats.
		try {
			const reqHost = new URL(origin).host;
			for (const a of allowedOrigins) {
				// allowed entry may be a full origin or just a host
				let allowedHost = a;
				try {
					if (a.includes('://')) allowedHost = new URL(a).host;
				} catch (e) {
					// fall back to raw value
					allowedHost = a;
				}
				if (allowedHost === reqHost) return callback(null, origin);
			}
		} catch (e) {
			console.warn('CORS origin parse failed for', origin, String(e));
		}
		console.warn('CORS denied origin:', origin, 'allowed:', allowedOrigins);
		return callback(new Error('Not allowed by CORS'));
	},
	methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
	// include common headers clients may send, including the custom x-refresh-token header
	allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin', 'X-Refresh-Token', 'x-refresh-token'],
	credentials: true
};

// Allow credentialed requests (cookies) from the frontend origin
app.use(cors(corsOptions));

// Allow preflight requests for all routes using the same options
app.options('*', cors(corsOptions));
app.use(express.json());
app.use(cookieParser());

app.use('/api/auth', authRoutes);
app.use('/api/posts', postsRoutes);
app.use('/api/posts', likesRoutes);
app.use('/api/posts', commentsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/push', pushRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/users', followsRoutes);
app.use('/api/messages', messagesRoutes);
app.use('/api/stories', storiesRoutes);
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

app.get('/health', (req, res) => res.json({ status: 'ok' }));

export default app;
