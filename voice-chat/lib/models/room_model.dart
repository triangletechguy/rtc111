import 'package:flutter/material.dart';

class RoomModel {
  const RoomModel({
    required this.id,
    required this.title,
    required this.ownerName,
    required this.roomTag,
    required this.onlineCount,
    required this.level,
    required this.notice,
    required this.gradient,
    this.isMine = false,
  });

  final String id;
  final String title;
  final String ownerName;
  final String roomTag;
  final int onlineCount;
  final int level;
  final String notice;
  final List<Color> gradient;
  final bool isMine;
}
