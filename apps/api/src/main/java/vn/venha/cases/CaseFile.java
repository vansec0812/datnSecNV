package vn.venha.cases;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "case_file")
class CaseFile {
  @Id UUID id;
  String owner;
  String status;
  @Version long version;

  void move(String next) {
    status = next;
  }
}
