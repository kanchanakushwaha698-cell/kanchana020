const nodemailer = require('nodemailer');
const crypto = require('crypto');

/**
 * Email service for sending OTPs and notifications
 */

// In-memory OTP storage with expiry
const otpStore = new Map();

/**
 * Generate a random 6-digit OTP
 * @returns {string} 6-digit OTP
 */
function generateOTP() {
  return crypto.randomInt(100000, 999999).toString();
}

/**
 * Store OTP with expiry (5 minutes)
 * @param {string} email - Admin email
 * @param {string} otp - Generated OTP
 */
function storeOTP(email, otp) {
  const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes
  otpStore.set(email.toLowerCase(), { otp, expiresAt, attempts: 0 });
}

/**
 * Verify OTP for an email
 * @param {string} email - Admin email
 * @param {string} otp - OTP to verify
 * @returns {boolean} Whether OTP is valid
 */
function verifyOTP(email, otp) {
  const stored = otpStore.get(email.toLowerCase());
  
  if (!stored) {
    return false;
  }
  
  // Check expiry
  if (Date.now() > stored.expiresAt) {
    otpStore.delete(email.toLowerCase());
    return false;
  }
  
  // Check attempts (max 3)
  if (stored.attempts >= 3) {
    otpStore.delete(email.toLowerCase());
    return false;
  }
  
  // Increment attempts
  stored.attempts++;
  
  // Verify OTP
  if (stored.otp === otp) {
    otpStore.delete(email.toLowerCase());
    return true;
  }
  
  return false;
}

/**
 * Create email transporter
 * Uses Gmail by default, can be configured with other SMTP providers
 */
function createTransporter() {
  // For production, use environment variables
  // For development, you can use Gmail with app password
  const config = {
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER || 'your-email@gmail.com',
      pass: process.env.EMAIL_PASSWORD || 'your-app-password'
    }
  };
  
  // If no credentials, use ethereal for testing
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) {
    console.warn('⚠️  EMAIL_USER and EMAIL_PASSWORD not configured. Using test mode.');
    // In test mode, just log the OTP instead of sending
    return null;
  }
  
  return nodemailer.createTransporter(config);
}

/**
 * Send OTP email to admin
 * @param {string} email - Admin email address
 * @param {string} otp - OTP code
 * @returns {Promise<Object>} Send result
 */
async function sendOTPEmail(email, otp) {
  const transporter = createTransporter();
  
  // Test mode - just log the OTP
  if (!transporter) {
    console.log('\n📧 [TEST MODE] Password Reset OTP');
    console.log('================================');
    console.log(`Email: ${email}`);
    console.log(`OTP: ${otp}`);
    console.log(`Valid for: 5 minutes`);
    console.log('================================\n');
    
    return {
      success: true,
      messageId: 'test-mode',
      testMode: true,
      otp: otp // Return OTP in test mode for easy access
    };
  }
  
  const mailOptions = {
    from: {
      name: 'Admin Portal',
      address: process.env.EMAIL_USER
    },
    to: email,
    subject: 'Admin Password Reset - OTP',
    html: `
      <!DOCTYPE html>
      <html>
      <head>
        <style>
          body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 600px;
            margin: 0 auto;
            padding: 20px;
          }
          .container {
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            border-radius: 10px;
            padding: 30px;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
          }
          .content {
            background: white;
            border-radius: 8px;
            padding: 30px;
          }
          h1 {
            color: #667eea;
            margin-top: 0;
          }
          .otp-box {
            background: #f7fafc;
            border: 2px dashed #667eea;
            border-radius: 8px;
            padding: 20px;
            text-align: center;
            margin: 20px 0;
          }
          .otp-code {
            font-size: 36px;
            font-weight: bold;
            color: #667eea;
            letter-spacing: 8px;
            font-family: 'Courier New', monospace;
          }
          .warning {
            background: #fff3cd;
            border-left: 4px solid #ffc107;
            padding: 12px;
            margin: 20px 0;
            border-radius: 4px;
          }
          .footer {
            margin-top: 30px;
            padding-top: 20px;
            border-top: 1px solid #e2e8f0;
            color: #718096;
            font-size: 14px;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="content">
            <h1>🔐 Admin Password Reset</h1>
            <p>Hello Admin,</p>
            <p>We received a request to reset your admin password. Use the OTP below to proceed:</p>
            
            <div class="otp-box">
              <div class="otp-code">${otp}</div>
              <p style="margin: 10px 0 0 0; color: #666;">Valid for 5 minutes</p>
            </div>
            
            <div class="warning">
              <strong>⚠️ Security Notice:</strong>
              <ul style="margin: 5px 0;">
                <li>Do not share this OTP with anyone</li>
                <li>This OTP expires in 5 minutes</li>
                <li>You have 3 attempts to enter the correct OTP</li>
              </ul>
            </div>
            
            <p>If you didn't request this password reset, please ignore this email or contact support immediately.</p>
            
            <div class="footer">
              <p>This is an automated message. Please do not reply to this email.</p>
              <p>© ${new Date().getFullYear()} Admin Portal. All rights reserved.</p>
            </div>
          </div>
        </div>
      </body>
      </html>
    `,
    text: `
      Admin Password Reset OTP
      
      Your OTP: ${otp}
      Valid for: 5 minutes
      
      If you didn't request this, please ignore this email.
      
      Security tips:
      - Do not share this OTP with anyone
      - This OTP expires in 5 minutes
      - You have 3 attempts to enter the correct OTP
    `
  };
  
  try {
    const info = await transporter.sendMail(mailOptions);
    console.log(`✅ OTP email sent to ${email}: ${info.messageId}`);
    return {
      success: true,
      messageId: info.messageId
    };
  } catch (error) {
    console.error('❌ Failed to send OTP email:', error);
    throw new Error('Failed to send OTP email');
  }
}

/**
 * Request password reset OTP
 * @param {string} email - Admin email
 * @returns {Promise<Object>} Result with success status
 */
async function requestPasswordReset(email) {
  const otp = generateOTP();
  storeOTP(email, otp);
  
  try {
    const result = await sendOTPEmail(email, otp);
    return {
      success: true,
      message: 'OTP sent to your email',
      testMode: result.testMode,
      otp: result.testMode ? result.otp : undefined // Only expose in test mode
    };
  } catch (error) {
    // Remove stored OTP if email fails
    otpStore.delete(email.toLowerCase());
    throw error;
  }
}

module.exports = {
  generateOTP,
  storeOTP,
  verifyOTP,
  sendOTPEmail,
  requestPasswordReset,
  // Export for testing
  _otpStore: otpStore
};
