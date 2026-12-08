// Authorization Controller used for user registration and login
import bcrypt from "bcryptjs";
import User from "../models/user.js";
import jwt from "jsonwebtoken";
import { logger } from "../config/logger.js";

const MIN_NAME_LENGTH = 2;
const MAX_NAME_LENGTH = 20;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

function serializeUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
  };
}

export async function registerController(req, res) {
  try {
    const { name, email, password } = req.body;
    // Validate require fields
    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !name.trim() ||
      !email.trim() ||
      !password
    ) {
      return res.status(400).json({
        success: false,
        message: "Name, email and password are required",
      });
    }

    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();

    // Name validation: Ensure the name is between 2 to 20 characters
    if (
      normalizedName.length < MIN_NAME_LENGTH ||
      normalizedName.length > MAX_NAME_LENGTH
    ) {
      return res.status(400).json({
        success: false,
        message: "Name must between 2 to 20 characters",
      });
    }
    // Email validation: Ensure the email is a valid format
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Email must be vaild address ",
      });
    }
    // Password validation: Ensure the password is at least 8 characters long
    if (
      password.length < MIN_PASSWORD_LENGTH ||
      password.length > MAX_PASSWORD_LENGTH
    ) {
      return res.status(400).json({
        success: false,
        message: "Password must be between 8 and 128 characters.",
      });
    }

    // Hash Password before saving to database
    const hashedPassword = await bcrypt.hash(password, 12);
    // Create the user in MongoDB
    const user = await User.create({
      name: normalizedName,
      email: normalizedEmail,
      password: hashedPassword,
    });
    return res.status(201).json({
      success: true,
      message: "Account created sucessful",
      user: serializeUser(user),
    });
  } catch (error) {
    logger.error(
      { errorCode: error.code, requestId: req.id },
      "Registration failed",
    );

    // Handle a duplicate email if two requests are made at the same time
    if (error.code === 11000) {
      return res.status(400).json({
        success: false,
        message: "Email already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to create account",
    });
  }
}

// Login Controller
export async function loginController(req, res) {
  try {
    const { email, password } = req.body;

    if (
      typeof email !== "string" ||
      typeof password !== "string" ||
      !email.trim() ||
      !password ||
      password.length > MAX_PASSWORD_LENGTH
    ) {
      return res.status(400).json({
        sucesss: false,
        message: "Email and password are required",
      });
    }
    // JWT SECRET
    if (!process.env.JWT_SECRET) {
      throw new Error("JWT_SECRET is not configured");
    }

    const normalizedEmail = email.trim().toLocaleLowerCase();

    // The password
    const user = await User.findOne({
      email: normalizedEmail,
    }).select("+password");

    if (!user) {
      return res.status(401).json({
        sucesss: false,
        message: "Invalid email or Password",
      });
    }
    // Compare the provided password with the hashed password stored in the database
    const passwordMatches = await bcrypt.compare(password, user.password);

    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: "Invaild email or Password",
      });
    }

    // Create a signed JWT JSON WebToken
    const token = jwt.sign({}, process.env.JWT_SECRET, {
      subject: user._id.toString(),
      expiresIn: process.env.JWT_EXPIRES_IN || "1d",
    });
    return res.status(200).json({
      success: true,
      message: "Login successful",
      token,
      user: serializeUser(user),
    });
  } catch (error) {
    logger.error(
      { errorName: error.name, requestId: req.id },
      "Login failed",
    );
    return res.status(500).json({
      sucesss: false,
      message: "Unable to Log In",
    });
  }
}

export async function updateProfileController(req, res) {
  const name = req.body?.name;
  if (typeof name !== "string") {
    return res.status(400).json({
      success: false,
      message: "A valid name is required.",
    });
  }

  const normalizedName = name.trim();
  if (
    normalizedName.length < MIN_NAME_LENGTH ||
    normalizedName.length > MAX_NAME_LENGTH
  ) {
    return res.status(400).json({
      success: false,
      message: `Name must be between ${MIN_NAME_LENGTH} and ${MAX_NAME_LENGTH} characters.`,
    });
  }

  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found.",
      });
    }

    user.name = normalizedName;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Name updated successfully.",
      user: serializeUser(user),
    });
  } catch (error) {
    logger.error(
      { errorName: error.name, requestId: req.id },
      "Profile update failed",
    );
    return res.status(500).json({
      success: false,
      message: "Unable to update your profile.",
    });
  }
}

export async function changePasswordController(req, res) {
  const { currentPassword, newPassword } = req.body || {};
  if (
    typeof currentPassword !== "string" ||
    !currentPassword ||
    currentPassword.length > MAX_PASSWORD_LENGTH ||
    typeof newPassword !== "string" ||
    newPassword.length < MIN_PASSWORD_LENGTH ||
    newPassword.length > MAX_PASSWORD_LENGTH
  ) {
    return res.status(400).json({
      success: false,
      message: `Enter your current password and a new password between ${MIN_PASSWORD_LENGTH} and ${MAX_PASSWORD_LENGTH} characters.`,
    });
  }

  try {
    const user = await User.findById(req.user.id).select("+password");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Account not found.",
      });
    }

    const currentPasswordMatches = await bcrypt.compare(
      currentPassword,
      user.password,
    );
    if (!currentPasswordMatches) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect.",
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: "Choose a new password that is different from your current one.",
      });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password updated successfully.",
    });
  } catch (error) {
    logger.error(
      { errorName: error.name, requestId: req.id },
      "Password change failed",
    );
    return res.status(500).json({
      success: false,
      message: "Unable to change your password.",
    });
  }
}
