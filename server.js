const express = require('express');
const cors = require('cors');
const path = require('path');
const nodemailer = require('nodemailer');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN;

const EMAIL_SERVICE = process.env.EMAIL_SERVICE || 'gmail';
const EMAIL_USER = process.env.EMAIL_USER;
const EMAIL_PASS = process.env.EMAIL_PASS;
const EMAIL_TO = process.env.EMAIL_TO || EMAIL_USER;

const transporter = nodemailer.createTransport({
    service: EMAIL_SERVICE,
    auth: {
        user: EMAIL_USER,
        pass: EMAIL_PASS
    }
});

// Security headers & middleware
app.disable('x-powered-by');
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
});

app.use(cors({
    origin: ALLOWED_ORIGIN ? ALLOWED_ORIGIN.split(',').map(o => o.trim()) : false
}));
app.use(express.json({ limit: '16kb' }));
app.use(express.urlencoded({ extended: true, limit: '16kb' }));

// Serve only public static assets (avoid exposing server.js, package.json, etc.)
app.use(express.static(path.join(__dirname, 'public')));

const PUBLIC_FILES = new Set([
    '/index.html',
    '/style.css',
    '/main.js',
    '/Me.jpeg',
    '/googlef7666ab417bd625e.html'
]);

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('*', (req, res, next) => {
    if (PUBLIC_FILES.has(req.path)) {
        return res.sendFile(path.join(__dirname, req.path.slice(1)));
    }
    return next();
});

// Simple API endpoint for the contact form
app.post('/api/contact', async (req, res) => {
    const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const rawMessage = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

    if (!rawName || !rawEmail || !rawMessage) {
        return res.status(400).json({ success: false, message: 'Please provide name, email, and message.' });
    }

    if (rawName.length > 100 || rawEmail.length > 254 || rawMessage.length > 2000) {
        return res.status(400).json({ success: false, message: 'Input exceeds maximum allowed length.' });
    }

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailPattern.test(rawEmail) || /[\r\n]/.test(rawEmail)) {
        return res.status(400).json({ success: false, message: 'Please provide a valid email address.' });
    }

    const safeName = rawName.replace(/[\r\n]+/g, ' ');

    if (!EMAIL_USER || !EMAIL_PASS) {
        return res.status(500).json({
            success: false,
            message: 'Email service is not configured. Set EMAIL_USER and EMAIL_PASS in your environment.'
        });
    }

    const mailOptions = {
        from: `"Portfolio Contact" <${EMAIL_USER}>`,
        to: EMAIL_TO,
        subject: `Portfolio Contact from ${safeName}`,
        text: `Name: ${safeName}\nEmail: ${rawEmail}\nMessage:\n${rawMessage}`,
        replyTo: rawEmail
    };

    try {
        await transporter.sendMail(mailOptions);
        res.status(200).json({ success: true, message: 'Message sent successfully!' });
    } catch (error) {
        console.error('Error sending email:', error.message);
        res.status(500).json({ success: false, message: 'Failed to send email. Check server logs for details.' });
    }
});

// Start the server
app.listen(PORT, () => {
    console.log(`Server is running on http://localhost:${PORT}`);
});
