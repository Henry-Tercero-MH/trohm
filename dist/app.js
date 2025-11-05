"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const swagger_ui_express_1 = __importDefault(require("swagger-ui-express"));
const yamljs_1 = __importDefault(require("yamljs"));
const path_1 = __importDefault(require("path"));
const fs_1 = __importDefault(require("fs"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const auth_1 = __importDefault(require("./routes/auth"));
const posts_1 = __importDefault(require("./routes/posts"));
const likes_1 = __importDefault(require("./routes/likes"));
const comments_1 = __importDefault(require("./routes/comments"));
const notifications_1 = __importDefault(require("./routes/notifications"));
const push_1 = __importDefault(require("./routes/push"));
const users_1 = __importDefault(require("./routes/users"));
const follows_1 = __importDefault(require("./routes/follows"));
const messages_1 = __importDefault(require("./routes/messages"));
const stories_1 = __importDefault(require("./routes/stories"));
// Load Swagger/OpenAPI file in a way that works both in dev (src/) and after build (dist/)
const possibleDistPath = path_1.default.join(__dirname, 'docs', 'openapi.yaml');
const possibleSrcPath = path_1.default.join(process.cwd(), 'src', 'docs', 'openapi.yaml');
const swaggerPath = fs_1.default.existsSync(possibleDistPath) ? possibleDistPath : possibleSrcPath;
const swaggerDocument = yamljs_1.default.load(swaggerPath);
const app = (0, express_1.default)();
// Build whitelist from FRONTEND_URL or FRONTEND_URLS env var (comma separated)
const rawFrontend = process.env.FRONTEND_URLS || process.env.FRONTEND_URL || 'http://localhost:3000';
const allowedOrigins = rawFrontend.split(',').map(s => s.trim()).filter(Boolean);
console.log('Allowed CORS origins:', allowedOrigins);
// Build a reusable CORS options object so preflight uses the same configuration
const corsOptions = {
    origin: (origin, callback) => {
        // if no origin (eg. server-to-server, curl), allow
        if (!origin)
            return callback(null, true);
        // Normalize and compare hosts so entries like 'tr0hm.vercel.app' or 'https://tr0hm.vercel.app'
        // both match. This is more tolerant for env var formats.
        try {
            const reqHost = new URL(origin).host;
            for (const a of allowedOrigins) {
                // allowed entry may be a full origin or just a host
                let allowedHost = a;
                try {
                    if (a.includes('://'))
                        allowedHost = new URL(a).host;
                }
                catch (e) {
                    // fall back to raw value
                    allowedHost = a;
                }
                if (allowedHost === reqHost)
                    return callback(null, origin);
            }
        }
        catch (e) {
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
app.use((0, cors_1.default)(corsOptions));
// Allow preflight requests for all routes using the same options
app.options('*', (0, cors_1.default)(corsOptions));
app.use(express_1.default.json());
app.use((0, cookie_parser_1.default)());
app.use('/api/auth', auth_1.default);
app.use('/api/posts', posts_1.default);
app.use('/api/posts', likes_1.default);
app.use('/api/posts', comments_1.default);
app.use('/api/notifications', notifications_1.default);
app.use('/api/push', push_1.default);
app.use('/api/users', users_1.default);
app.use('/api/users', follows_1.default);
app.use('/api/messages', messages_1.default);
app.use('/api/stories', stories_1.default);
app.use('/api/docs', swagger_ui_express_1.default.serve, swagger_ui_express_1.default.setup(swaggerDocument));
app.get('/health', (req, res) => res.json({ status: 'ok' }));
exports.default = app;
