import { lib } from "../../../lib";
import { dao } from "../../../db/dao";
import { NotFoundException } from "../../../lib/errors";
import {
  UpdateProfileBody,
  UpdateSettingsBody,
} from "../../../lib/validators/user";
import { services } from "../index";

async function findUser(userId: string) {
  const user = await dao.User.findById(userId);
  if (!user) throw new NotFoundException("User not found");
  return user;
}

const UserService = {
  async getProfile(userId: string) {
    return await findUser(userId);
  },

  async updateProfile(userId: string, body: UpdateProfileBody) {
    await findUser(userId);

    return await dao.User.update(userId, {
      firstName: body.first_name,
      lastName: body.last_name,
      displayName: body.display_name,
      avatarUrl: body.avatar_url,
    });
  },

  async getSettings(userId: string) {
    await findUser(userId);
    return await dao.UserSettings.findOrCreate(userId);
  },

  async updateSettings(userId: string, body: UpdateSettingsBody) {
    await findUser(userId);

    return await dao.UserSettings.upsert(userId, {
      timezone: body.timezone,
      locale: body.locale,
      defaultReminderMinutes: body.default_reminder_minutes,
      defaultEventDurationMinutes: body.default_event_duration_minutes,
      timezoneBehavior: body.timezone_behavior,
      criticalRemindersEnabled: body.critical_reminders_enabled,
      theme: body.theme,
      notificationSound: body.notification_sound,
    });
  },

  // The Profile screen's counters. "This week" counts occurrences from Monday to Sunday in the user's zone.
  async getStats(userId: string) {
    await findUser(userId);
    const settings = await dao.UserSettings.findOrCreate(userId);
    const week = lib.time.weekBounds(new Date(), settings.timezone);

    const [events, notes, thisWeek] = await Promise.all([
      dao.Events.countByUserId(userId),
      dao.Notes.countByUserId(userId),
      services.EventService.occurrencesBetween(userId, week.start, week.end),
    ]);
    return { events, notes, thisWeek: thisWeek.length };
  },

  async deleteAccount(userId: string) {
    await findUser(userId);
    await dao.User.delete(userId);
  },
};

export { UserService };
