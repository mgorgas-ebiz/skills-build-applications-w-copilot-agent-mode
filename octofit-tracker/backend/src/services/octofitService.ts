import mongoose from 'mongoose';
import { Activity, Team, User, Workout } from '../models/index.js';

function httpError(status: number, message: string) {
  return Object.assign(new Error(message), { status });
}

function isObjectId(value: unknown): value is string {
  return typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);
}

export async function listActivities() {
  return Activity.find().lean();
}

export async function createActivity(input: unknown) {
  if (!input || typeof input !== 'object') throw httpError(400, 'Invalid activity');
  const { userId, teamId, type, minutes } = input as {
    userId?: unknown;
    teamId?: unknown;
    type?: unknown;
    minutes?: unknown;
  };
  if (!isObjectId(userId) || !isObjectId(teamId)) throw httpError(400, 'A valid userId and teamId are required');
  if (typeof type !== 'string' || !type.trim()) throw httpError(400, 'Activity type is required');
  if (typeof minutes !== 'number' || !Number.isFinite(minutes) || minutes < 1) throw httpError(400, 'Minutes must be a positive number');
  const [user, team] = await Promise.all([User.findById(userId).lean(), Team.findById(teamId).lean()]);
  if (!user) throw httpError(404, 'User not found');
  if (!team) throw httpError(404, 'Team not found');
  const activity = await Activity.create({
    user: userId,
    team: teamId,
    type: type.trim(),
    minutes,
    points: minutes,
    occurredAt: new Date(),
  });
  return activity.toObject();
}

export async function listTeams() {
  return Team.find().lean();
}

export async function createTeam(input: unknown) {
  if (!input || typeof input !== 'object') throw httpError(400, 'Invalid team');
  const { name, mascot, members } = input as { name?: unknown; mascot?: unknown; members?: unknown };
  if (typeof name !== 'string' || !name.trim()) throw httpError(400, 'Team name is required');
  if (typeof mascot !== 'string' || !mascot.trim()) throw httpError(400, 'Team mascot is required');
  const memberIds = Array.isArray(members) ? members.filter(isObjectId) : [];
  if (Array.isArray(members) && memberIds.length !== members.length) throw httpError(400, 'Invalid team member ID');
  if (memberIds.length) {
    const count = await User.countDocuments({ _id: { $in: memberIds } });
    if (count !== memberIds.length) throw httpError(404, 'One or more team members were not found');
  }
  const team = await Team.create({ name: name.trim(), mascot: mascot.trim(), members: memberIds });
  if (memberIds.length) await User.updateMany({ _id: { $in: memberIds } }, { $set: { team: team._id } });
  return team.toObject();
}

export async function getLeaderboard() {
  const totals = await Activity.aggregate([
    { $group: { _id: '$team', totalPoints: { $sum: '$points' } } },
  ]);
  const teams = await Team.find({ _id: { $in: totals.map((entry) => entry._id) } }).lean();
  const teamNames = new Map(teams.map((team) => [team._id.toString(), team.name]));
  return totals
    .map((entry) => ({
      teamName: teamNames.get(entry._id.toString()) ?? 'Unknown team',
      totalPoints: entry.totalPoints,
    }))
    .sort((left, right) => right.totalPoints - left.totalPoints || left.teamName.localeCompare(right.teamName))
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
}

export async function suggestWorkouts(userEmail: string) {
  const user = await User.findOne({ email: userEmail }).lean();
  if (!user) throw httpError(404, 'User not found');
  const recentActivities = await Activity.find({ user: user._id }).sort({ occurredAt: -1 }).limit(5).lean();
  const recentTypes = new Set(recentActivities.map((activity) => activity.type.toLowerCase()));
  const goal = user.fitnessGoal.toLowerCase();
  const focus = recentTypes.has('strength') ? 'strength'
    : recentTypes.has('run') || recentTypes.has('walk') || goal.includes('endurance') ? 'endurance'
    : goal;
  const workouts = await Workout.find({}).lean();
  const matching = workouts.filter((workout) => workout.focus.toLowerCase() === focus);
  const [suggestion] = [...matching, ...workouts].filter((workout, index, all) =>
    all.findIndex((candidate) => candidate._id.toString() === workout._id.toString()) === index,
  ).slice(0, 3);
  if (!suggestion) return [];
  const reasonActivity = recentTypes.has('run') ? 'Recent running activity'
    : recentTypes.has('strength') ? 'Recent strength activity'
    : 'Your fitness goal';
  return [{
    ...suggestion,
    reason: `${reasonActivity} suggests ${focus} workouts.`,
  }];
}

export { User };
