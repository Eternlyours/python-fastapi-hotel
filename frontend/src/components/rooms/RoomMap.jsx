import RoomCard from "./RoomCard.jsx";

export default function RoomMap({ rooms, selectedRoomId, onSelectRoom }) {
  return (
    <div className="room-map-scroll">
      {rooms.map((room) => (
        <div className="room-map-item" key={room.id}>
          <RoomCard
            room={room}
            isSelected={room.id === selectedRoomId}
            onClick={onSelectRoom ? () => onSelectRoom(room) : undefined}
          />
        </div>
      ))}
    </div>
  );
}
