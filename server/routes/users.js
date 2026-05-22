const router  = require("express").Router();
const User    = require("../models/User");
const protect = require("../middleware/authMiddleware");

// GET /api/users/:handle  — public profile
router.get("/:handle", async (req, res) => {
  try {
    const user = await User.findOne({ handle: req.params.handle })
      .select("-password");
    if (!user) return res.status(404).json({ message: "User not found." });
    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// PUT /api/users/me  — update own profile (protected)
// Accepts: firstName, lastName, handle, bio, avatar (Cloudinary URL)
router.put("/me", protect, async (req, res) => {
  try {
    const allowed = ["firstName", "lastName", "handle", "bio", "avatar"];
    const updates = {};
    allowed.forEach((f) => { if (req.body[f] !== undefined) updates[f] = req.body[f]; });

    // If changing handle, make sure it's not taken
    if (updates.handle && updates.handle !== req.user.handle) {
      const taken = await User.findOne({ handle: updates.handle });
      if (taken) return res.status(400).json({ message: "Handle already taken." });
    }

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select("-password");

    res.json(user);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
