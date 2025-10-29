import express from 'express';
import cors from 'cors';
import swaggerUi from 'swagger-ui-express';
import YAML from 'yamljs';

import cookieParser from 'cookie-parser';
import authRoutes from './routes/auth';
import postsRoutes from './routes/posts';
import likesRoutes from './routes/likes';
import commentsRoutes from './routes/comments';
import notificationsRoutes from './routes/notifications';
import usersRoutes from './routes/users';
import followsRoutes from './routes/follows';
import messagesRoutes from './routes/messages';
import storiesRoutes from './routes/stories';

const swaggerDocument = YAML.load('./src/docs/openapi.yaml');

const app = express();
// Allow credentialed requests (cookies) from the frontend origin
app.use(
	cors({
			origin: process.env.FRONTEND_URL || 'http://localhost:3000',
			methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
		allowedHeaders: ['Content-Type', 'Authorization']
	})
);
app.use(express.json());
app.use(cookieParser());

app.use('/api/auth', authRoutes);
app.use('/api/posts', postsRoutes);
app.use('/api/posts', likesRoutes);
app.use('/api/posts', commentsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/users', followsRoutes);
app.use('/api/messages', messagesRoutes);
app.use('/api/stories', storiesRoutes);
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

app.get('/health', (req, res) => res.json({ status: 'ok' }));

export default app;
