import 'package:flutter/material.dart';

import '../models/chat_message.dart';
import '../models/room_model.dart';
import '../models/seat_model.dart';
import 'app_theme.dart';

final List<RoomModel> popularRooms = [
  const RoomModel(
    id: 'room_royal_music',
    title: 'Royal Music Night',
    ownerName: 'MaSTuRa',
    roomTag: 'Music',
    onlineCount: 486,
    level: 4,
    notice: 'Welcome to my room, let\'s chat together!',
    gradient: [Color(0xFF2563EB), Color(0xFF7C3AED)],
  ),
  const RoomModel(
    id: 'room_fun_bd',
    title: 'Bangla Fun Zone',
    ownerName: 'Niloy Host',
    roomTag: 'Chat',
    onlineCount: 733,
    level: 8,
    notice: 'Respect everyone and enjoy voice party.',
    gradient: [Color(0xFFEC4899), Color(0xFF8B5CF6)],
  ),
  const RoomModel(
    id: 'room_castle',
    title: 'Dream Castle Room',
    ownerName: 'Queen Riya',
    roomTag: 'Party',
    onlineCount: 901,
    level: 12,
    notice: 'Daily gifts, games, music and friends.',
    gradient: [Color(0xFF06B6D4), Color(0xFF3B82F6)],
  ),
  const RoomModel(
    id: 'room_game',
    title: 'Dragon Game & Gifts',
    ownerName: 'Dragon King',
    roomTag: 'Game',
    onlineCount: 642,
    level: 9,
    notice: 'Play mini game and win gifts.',
    gradient: [Color(0xFFF97316), Color(0xFFEF4444)],
  ),
  const RoomModel(
    id: 'room_love',
    title: 'Friends & Love Story',
    ownerName: 'Ariana',
    roomTag: 'Social',
    onlineCount: 312,
    level: 6,
    notice: 'Friendly talk only. No abuse.',
    gradient: [Color(0xFFDB2777), Color(0xFF9333EA)],
  ),
];

final List<RoomModel> myRooms = [
  const RoomModel(
    id: 'my_room_1',
    title: 'My RTC Test Room',
    ownerName: 'Ashik',
    roomTag: 'Testing',
    onlineCount: 12,
    level: 1,
    notice: 'RTC testing room connected with your own server later.',
    gradient: [AppColors.green, AppColors.cyan],
    isMine: true,
  ),
  const RoomModel(
    id: 'my_room_2',
    title: 'Developer Demo Room',
    ownerName: 'Ashik',
    roomTag: 'Dev',
    onlineCount: 5,
    level: 2,
    notice: 'Use this room to test seats, mic and gifts.',
    gradient: [AppColors.amber, AppColors.pink],
    isMine: true,
  ),
];

List<SeatModel> initialSeats() {
  return const [
    SeatModel(number: 1, userName: 'Host', level: 4, isHost: true, isSpeaking: true),
    SeatModel(number: 2, userName: 'Riya', level: 6, isSpeaking: true),
    SeatModel(number: 3, userName: 'Nabil', level: 2),
    SeatModel(number: 4),
    SeatModel(number: 5),
    SeatModel(number: 6, isLocked: true),
    SeatModel(number: 7, isLocked: true),
    SeatModel(number: 8),
    SeatModel(number: 9),
    SeatModel(number: 10),
    SeatModel(number: 11),
    SeatModel(number: 12),
  ];
}

final List<ChatMessage> starterMessages = [
  const ChatMessage(
    sender: 'System',
    message: 'Welcome to Voice Palace! Please respect each other and talk politely.',
    isSystem: true,
  ),
  const ChatMessage(sender: 'MaSTuRa', message: 'entered room'),
  const ChatMessage(sender: 'Announcement', message: 'Welcome to my room, let\'s chat together!'),
];
